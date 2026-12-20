import {argbFromHex,hexFromArgb,Hct,SchemeTonalSpot,SchemeFidelity,SchemeContent,SchemeMonochrome,SchemeNeutral,SchemeVibrant,SchemeExpressive} from '@material/material-color-utilities';

export const MATERIAL_VARIANTS=['tonal-spot','fidelity','content','monochrome','neutral','vibrant','expressive'] as const;
export type MaterialVariant=typeof MATERIAL_VARIANTS[number];
export const MATERIAL_COLOR_ROLES=['primary','onPrimary','primaryContainer','onPrimaryContainer','primaryFixed','primaryFixedDim','onPrimaryFixed','onPrimaryFixedVariant','secondary','onSecondary','secondaryContainer','onSecondaryContainer','secondaryFixed','secondaryFixedDim','onSecondaryFixed','onSecondaryFixedVariant','tertiary','onTertiary','tertiaryContainer','onTertiaryContainer','tertiaryFixed','tertiaryFixedDim','onTertiaryFixed','onTertiaryFixedVariant','error','onError','errorContainer','onErrorContainer','background','onBackground','surface','surfaceDim','surfaceBright','surfaceContainerLowest','surfaceContainerLow','surfaceContainer','surfaceContainerHigh','surfaceContainerHighest','onSurface','surfaceVariant','onSurfaceVariant','inverseSurface','inverseOnSurface','inversePrimary','outline','outlineVariant','shadow','scrim','surfaceTint'] as const;
export type MaterialColorRole=typeof MATERIAL_COLOR_ROLES[number];
export type MaterialMode='light'|'dark';
export interface MaterialOptions {sourceColor?:string;variant?:MaterialVariant;contrastLevel?:number;brandFont?:string;plainFont?:string;}
export interface MaterialTypography {fontFamily:string;fontSize:number;lineHeight:number;fontWeight:number;letterSpacing:number;}
export interface MaterialTheme {
  version:1;
  options:Required<MaterialOptions>;
  palettes:Record<string,Record<string,string>>;
  schemes:Record<MaterialMode,Record<MaterialColorRole,string>>;
  typography:Record<string,MaterialTypography>;
  shape:Record<string,number>;
  state:Record<string,number>;
  elevation:readonly number[];
  motion:{duration:Record<string,number>;easing:Record<string,readonly number[]>};
  bindings?:Partial<Record<MaterialColorRole,string>>;
}
const constructors={'tonal-spot':SchemeTonalSpot,fidelity:SchemeFidelity,content:SchemeContent,monochrome:SchemeMonochrome,neutral:SchemeNeutral,vibrant:SchemeVibrant,expressive:SchemeExpressive};
// Baseline M3 type scale. Expressive emphasized styles are a separate profile.
const typescale:Record<string,readonly [number,number,number,number]>={
  'display-large':[57,64,400,-.25],'display-medium':[45,52,400,0],'display-small':[36,44,400,0],
  'headline-large':[32,40,400,0],'headline-medium':[28,36,400,0],'headline-small':[24,32,400,0],
  'title-large':[22,28,400,0],'title-medium':[16,24,500,.15],'title-small':[14,20,500,.1],
  'body-large':[16,24,400,.5],'body-medium':[14,20,400,.25],'body-small':[12,16,400,.4],
  'label-large':[14,20,500,.1],'label-medium':[12,16,500,.5],'label-small':[11,16,500,.5],
};
export function generateMaterialTheme(input:MaterialOptions={}):MaterialTheme {
  const options={sourceColor:'#6750a4',variant:'tonal-spot' as MaterialVariant,contrastLevel:0,brandFont:'Roboto',plainFont:'Roboto',...input};
  if(!/^#[\da-f]{6}$/i.test(options.sourceColor))throw new Error('MD3 sourceColor must be an opaque #RRGGBB color.');
  if(!Object.hasOwn(constructors,options.variant))throw new Error(`Unknown MD3 variant: ${options.variant}`);
  if(!Number.isFinite(options.contrastLevel)||options.contrastLevel< -1||options.contrastLevel>1)throw new Error('MD3 contrastLevel must be between -1 and 1.');
  if([options.brandFont,options.plainFont].some(font=>!font.trim()||/[\x00-\x1f]/.test(font)))throw new Error('MD3 font names must be nonempty text.');
  options.sourceColor=options.sourceColor.toLowerCase();
  const Scheme=constructors[options.variant],source=Hct.fromInt(argbFromHex(options.sourceColor));
  const light=new Scheme(source,false,options.contrastLevel),dark=new Scheme(source,true,options.contrastLevel);
  const scheme=(value:SchemeTonalSpot)=>Object.fromEntries(MATERIAL_COLOR_ROLES.map(role=>[role,hexFromArgb(value[role])])) as Record<MaterialColorRole,string>;
  const palettes=Object.fromEntries(['primary','secondary','tertiary','neutral','neutralVariant','error'].map(name=>{
    const palette=light[`${name}Palette` as 'primaryPalette'];
    return[name,Object.fromEntries(Array.from({length:101},(_,tone)=>[String(tone),hexFromArgb(palette.tone(tone))]))];
  }));
  const typography=Object.fromEntries(Object.entries(typescale).map(([name,[fontSize,lineHeight,fontWeight,letterSpacing]])=>[name,{fontFamily:/^(display|headline)/.test(name)?options.brandFont:options.plainFont,fontSize,lineHeight,fontWeight,letterSpacing}]));
  return{version:1,options,palettes,schemes:{light:scheme(light),dark:scheme(dark)},typography,shape:{none:0,'extra-small':4,small:8,medium:12,large:16,'extra-large':28,full:9999},state:{hover:.08,focus:.12,pressed:.12,dragged:.16},elevation:[0,1,3,6,8,12],motion:{duration:{short1:50,short2:100,short3:150,short4:200,medium1:250,medium2:300,medium3:350,medium4:400,long1:450,long2:500,long3:550,long4:600,'extra-long1':700,'extra-long2':800,'extra-long3':900,'extra-long4':1000},easing:{standard:[.2,0,0,1],'standard-accelerate':[.3,0,1,1],'standard-decelerate':[0,0,0,1],'emphasized-accelerate':[.3,0,.8,.15],'emphasized-decelerate':[.05,.7,.1,1],linear:[0,0,1,1]}}};
}

export interface MaterialTokenInput {path:string[];name:string;value:unknown;type?:unknown;meta?:Record<string,unknown>;}
export interface MaterialCoreToken extends MaterialTokenInput {type:'color'|'typography'|'radius'|'number';}
export interface MaterialCoreCollection {name?:string;tokens:readonly MaterialTokenInput[];}
const kebab=(name:string)=>name.replace(/[A-Z]/g,letter=>'-'+letter.toLowerCase());

/** Explicit binding only: custom Alma tokens never acquire MD3 semantics by inference. */
export function adaptCoreTokensToMaterial(theme:MaterialTheme,bindings:Partial<Record<MaterialColorRole,string>>,sources:Record<MaterialMode,MaterialCoreCollection>):MaterialTheme {
  const result=structuredClone(theme);
  for(const mode of ['light','dark'] as const){
    const tokens=new Map<string,MaterialTokenInput>();
    for(const token of sources[mode].tokens){const id=[...token.path,token.name].join('/');if(tokens.has(id))throw new Error(`Ambiguous token identity: ${id}`);tokens.set(id,token);}
    for(const [role,id] of Object.entries(bindings)){
      if(!MATERIAL_COLOR_ROLES.includes(role as MaterialColorRole))throw new Error(`Unknown MD3 color role: ${role}`);
      const token=tokens.get(id!);
      if(!token||token.type!=='color'||typeof token.value!=='string'||!/^#[\da-f]{6}$/i.test(token.value))throw new Error(`MD3 ${mode}/${role}: ${id} must resolve to an opaque color token.`);
      result.schemes[mode][role as MaterialColorRole]=token.value.toLowerCase();
    }
  }
  result.bindings={...theme.bindings,...bindings};return result;
}

export function materialThemeToCoreTokens(theme:MaterialTheme,mode:MaterialMode='light'):{name:string;tokens:MaterialCoreToken[]} {
  const tokens:MaterialCoreToken[]=Object.entries(theme.schemes[mode]).map(([name,value])=>({path:['md','sys','color'],name:kebab(name),type:'color',value}));
  for(const [name,style]of Object.entries(theme.typography))for(const [property,value]of Object.entries(style))tokens.push({path:['md','sys','typescale',name],name:kebab(property),type:'typography',value,meta:{property}});
  for(const [name,value]of Object.entries(theme.shape))tokens.push({path:['md','sys','shape','corner'],name,type:'radius',value});
  for(const [name,value]of Object.entries(theme.state))tokens.push({path:['md','sys','state',name],name:'state-layer-opacity',type:'number',value});
  return{name:`MD3 ${mode}`,tokens};
}

type Token={$type:string;$value:unknown};
type Group={[key:string]:Group|Token|string|unknown};
const dimension=(value:number,unit='px'):Token=>({$type:'dimension',$value:{value,unit}});
const color=(hex:string):Token=>({$type:'color',$value:{colorSpace:'srgb',components:[1,3,5].map(start=>parseInt(hex.slice(start,start+2),16)/255),alpha:1}});

/** A standard DTCG token tree for one appearance; use two files to keep identities equal between modes. */
export function materialThemeToDtcg(theme:MaterialTheme,mode:MaterialMode='light'):Group {
  const palette=Object.fromEntries(Object.entries(theme.palettes).map(([name,tones])=>[kebab(name),Object.fromEntries(Object.entries(tones).map(([tone,hex])=>[tone,color(hex)]))]));
  const typography=Object.fromEntries(Object.entries(theme.typography).map(([name,value])=>[name,{$type:'typography',$value:{fontFamily:value.fontFamily,fontSize:{value:value.fontSize,unit:'px'},fontWeight:value.fontWeight,letterSpacing:{value:value.letterSpacing,unit:'px'},lineHeight:value.lineHeight/value.fontSize}}]));
  return{$extensions:{'alma.md3':{version:theme.version,mode,options:theme.options,bindings:theme.bindings??{}}},md:{ref:{palette},sys:{color:Object.fromEntries(Object.entries(theme.schemes[mode]).map(([role,hex])=>[kebab(role),color(hex)])),typescale:typography,shape:{corner:Object.fromEntries(Object.entries(theme.shape).map(([name,value])=>[name,dimension(value)]))},state:Object.fromEntries(Object.entries(theme.state).map(([name,value])=>[name,{'state-layer-opacity':{$type:'number',$value:value}}])),elevation:Object.fromEntries(theme.elevation.map((value,level)=>[`level${level}`,dimension(value)])),motion:{duration:Object.fromEntries(Object.entries(theme.motion.duration).map(([name,value])=>[name,{$type:'duration',$value:{value,unit:'ms'}}])),easing:Object.fromEntries(Object.entries(theme.motion.easing).map(([name,value])=>[name,{$type:'cubicBezier',$value:value}]))}}}};
}

export function exportMaterialJson(theme:MaterialTheme,mode:MaterialMode='light'):string {return JSON.stringify(materialThemeToDtcg(theme,mode),null,2)+'\n';}
export function exportMaterialCss(theme:MaterialTheme):string {
  const declarations=(mode:MaterialMode)=>Object.entries(theme.schemes[mode]).map(([role,value])=>`  --md-sys-color-${kebab(role)}: ${value};`).join('\n');
  const common:string[]=[];
  for(const [name,style]of Object.entries(theme.typography))for(const [property,value]of Object.entries({font:JSON.stringify(style.fontFamily),size:`${style.fontSize}px`,'line-height':`${style.lineHeight}px`,weight:String(style.fontWeight),tracking:`${style.letterSpacing}px`}))common.push(`  --md-sys-typescale-${name}-${property}: ${value};`);
  for(const [name,value]of Object.entries(theme.shape))common.push(`  --md-sys-shape-corner-${name}: ${value}px;`);
  for(const [name,value]of Object.entries(theme.state))common.push(`  --md-sys-state-${name}-state-layer-opacity: ${value};`);
  for(const [name,value]of Object.entries(theme.motion.duration))common.push(`  --md-sys-motion-duration-${name}: ${value}ms;`);
  for(const [name,value]of Object.entries(theme.motion.easing))common.push(`  --md-sys-motion-easing-${name}: cubic-bezier(${value.join(', ')});`);
  return`:root {\n${common.join('\n')}\n}\n:root, [data-md3-theme="light"] {\n${declarations('light')}\n}\n[data-md3-theme="dark"] {\n${declarations('dark')}\n}\n@media (prefers-color-scheme: dark) {\n  :root:not([data-md3-theme]) {\n${declarations('dark')}\n  }\n}\n`;
}
