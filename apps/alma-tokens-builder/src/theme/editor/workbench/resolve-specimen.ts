import type {CSSProperties} from 'vue';
import {appearancePath,resolveGeometryToken,canonicalTokenPath} from '../token-architecture';
import {createColorMaterializer} from '../../color-materialization';
import {elevationDepthPath,elevationShadow} from '../elevation';
import {SURFACE_MODEL_ROOT,SURFACE_INTENTS} from '../../semantic-path';
import type {ThemeBuilderConfig,ThemeMode} from '../domain';
import type {useThemeBuilderStore} from '../store';
import type {ComponentId,Variant} from './specifications';
import {componentSpecification,validateVariant} from './specifications';
import {resolveThemeAxes,type PlatformModeId} from '../theme-axes';
type Generated=ReturnType<typeof useThemeBuilderStore>['generated'];
export interface SpecimenDependency {slot:string;property:string;path:string;value:unknown;reference?:string;colorRef?:string;opacityRef?:string;opacity?:number;origin?:string;chain:string[];source:'token'|'figmaAdapter'}
export interface ResolvedSpecimen {styles:Record<string,CSSProperties>;dependencies:SpecimenDependency[];errors:string[];notes:string[];state:string;disabled:boolean;focus:boolean;figmaVariant?:string}
export interface SpecimenContext {mode:ThemeMode;density:'default'|'compact'|'comfortable';product:string;platform?:PlatformModeId;runtimeState?:string;prominence?:'high'|'medium'|'low'}
const stateMap:Record<string,string>={press:'pressed',focus:'focused'};
/** Consumer adapter only: selects inspected contracts; all token values use existing resolvers. */
export function resolveSpecimen(id:ComponentId,variant:Variant,g:Generated,config:ThemeBuilderConfig,context:SpecimenContext):ResolvedSpecimen{
 const result:ResolvedSpecimen={styles:{root:{},icon:{},title:{},description:{},body:{},footer:{},action:{},stage:{}},dependencies:[],errors:[],notes:[],state:'default',disabled:false,focus:false};
 const spec=componentSpecification(id);
 if(validateVariant(spec,variant)!=='supported'){result.errors.push('Unsupported Figma variant combination.');return result;}
 result.figmaVariant=spec.variants.find(row=>spec.axes.every(axis=>row.selection[axis.id]===variant[axis.id]))?.nodeId;
 if(!result.figmaVariant)result.notes.push('Core Control geometry adapter preview. This size does not identify an authored variant in the inspected Figma component set.');
 const {mode,density,product}=context;
 if(product!=='default'&&!config.products.some(p=>p.slug===product)){result.errors.push(`Unknown theme ${product}`);return result;}
 const appearance=new Map(g.canonicalTheme.map(token=>[appearancePath(token),token]));
 const geometry=new Map([...g.components,...g.themeGeometry].map(token=>[token.id,token]));
 const materializer=createColorMaterializer([...appearance].map(([id,token])=>({...token,id})),[...g.colors,...g.colorRoles],g.foundations,config.opacity);
 function pathFor(path:string){const candidate=product==='default'?path:path.replace('/default/',`/${product}/`);return appearance.has(candidate)||geometry.has(candidate)?candidate:path;}
 function color(slot:string,property:string,path:string){
  result.styles[slot]??={};path=pathFor(canonicalTokenPath(path));const token=appearance.get(path);
  if(!token){result.errors.push(`Missing color ${path}`);return;}
  try{const rgba=materializer.resolve(path,mode);const value=`rgba(${rgba.r*255}, ${rgba.g*255}, ${rgba.b*255}, ${rgba.a})`;const chain:string[]=[];let next=path;while(appearance.has(next)&&!chain.includes(next)){chain.push(next);next=appearance.get(next)![mode];}if(next)chain.push(next);
   result.styles[slot][property as keyof CSSProperties]=value as never;
   const composition=token[`${mode}ColorValue`];
   result.dependencies.push({slot,property,path,value,reference:token[mode],colorRef:composition?.colorRef,opacityRef:composition?.opacityRef,opacity:composition?.opacityRef?materializer.resolveOpacityRatio(composition.opacityRef):undefined,origin:token[`${mode}Origin`],chain,source:'token'});
  }catch(error){result.errors.push(String(error));}
 }
 function dimension(slot:string,property:string,path:string){
  result.styles[slot]??={};path=pathFor(path);try{const value=resolveGeometryToken([...geometry.values()],g.foundations,path,density);const chain:string[]=[];let next=path;while(geometry.has(next)&&!chain.includes(next)){chain.push(next);const token=geometry.get(next)!;next=token.density?.[density]??token.reference??'';}if(next)chain.push(next);
   result.styles[slot][property as keyof CSSProperties]=`${value}px` as never;result.dependencies.push({slot,property,path,value,reference:geometry.get(path)?.density?.[density]??geometry.get(path)?.reference,origin:geometry.get(path)?.origin,chain,source:'token'});return value;
  }catch(error){result.errors.push(String(error));return undefined;}
 }
 function adapter(slot:string,property:string,value:number,source:string){result.styles[slot][property as keyof CSSProperties]=`${value}px` as never;result.dependencies.push({slot,property,path:source,value,chain:[source],source:'figmaAdapter'});}
 function typography(slot:string,role:string,size:string){
  const row=g.typography.find(row=>row.role===role&&row.size===size);
  if(!row){result.errors.push(`Missing typography ${role}-${size}`);return;}
  const fields={fontFamily:row.fontFamily,fontSize:row.fontSize,lineHeight:row.lineHeight,fontWeight:row.fontWeight,letterSpacing:row.letterSpacing};
  result.styles[slot]={...result.styles[slot],...fields,fontSize:row.fontSize+'px',lineHeight:row.lineHeight+'px',letterSpacing:row.letterSpacing+'px'};
  for(const [property,value]of Object.entries(fields))result.dependencies.push({slot,property,path:row.id,value,chain:[row.id],source:'token'});
 }
 function surface(slot:string,intent:string,treatment:string,state:string,channel:string,css:string=channel==='foreground'?'color':channel==='border'?'borderColor':channel){
  const prominence=id==='button'?variant.Prominence:'low';
  const archetype=`${SURFACE_MODEL_ROOT}/intent/${intent}/treatment/${treatment}/prominence/${prominence}/state/${state}/${channel}`;
  const concrete=`theme/default/control/button/intent/${intent}/treatment/${treatment}/prominence/${prominence}/state/${state}/${channel}`;
  color(slot,css,id==='button'&&appearance.has(concrete)?concrete:archetype);
 }
 function control(size:string,concrete:'button'|'input'){
  for(const [property,css]of Object.entries({height:'minHeight',paddingInline:'paddingInline',paddingBlock:'paddingBlock',gap:'gap',radius:'borderRadius'})){
   const flat=`component/default/control/${concrete}/size/${size}/${property}`,nested=`component/default/control/${concrete}/control/size/${size}/${property}`;
   const value=dimension('root',css,geometry.has(flat)?flat:geometry.has(nested)?nested:`component/default/archetypes/control/size/${size}/${property}`);
   if(property==='height'&&value!==undefined)result.styles.root.height=`${value}px`;
  }
 }
 const rawState=variant.Disabled==='true'||variant.State==='disabled'?'disabled':context.runtimeState??stateMap[variant.State]??variant.State??'default';
 result.state=rawState;result.disabled=rawState==='disabled';result.focus=rawState==='focused'||variant.State==='selected'&&id!=='button';
 const size=variant.Size??'md';
 if(id==='button'){
  const intent=variant.Intent;
  if(!(SURFACE_INTENTS as readonly string[]).includes(intent)){result.errors.push(`Figma Button intent ${intent} has no declared Surface token contract. Define a product/adapter mapping before previewing it.`);return result;}
  control(size,'button');
  for(const channel of ['background','foreground','border'])surface('root',intent,variant.Treatment,rawState,channel);
  typography('root','label',size==='sm'?'sm':'md');
  if(variant.RadiusStrategy==='full')dimension('root','borderRadius','radius/full');
  if(!['default','disabled',...spec.axes.find(a=>a.id==='State')!.values.map(v=>stateMap[v]??v)].includes(rawState))result.errors.push(`Unsupported Button state ${rawState}`);
 }
 if(['input','textInput','passwordInput'].includes(id)){
  control(size,'input');typography('root','label','md');
  adapter('root','width',id==='passwordInput'?183:134,`figma:${result.figmaVariant??spec.figmaId}/width`);
  const appearanceVariant=id==='input'?variant.Variant:variant.IsError==='true'?'error-outline':variant.IsSuccess==='true'?'success-outline':variant.Intent;
  const intent=appearanceVariant==='error-outline'?'danger':appearanceVariant==='warning-outline'?'warning':appearanceVariant==='success-outline'?'success':'action';
  const plain=appearanceVariant==='plain',outline=appearanceVariant.endsWith('-outline');const state=rawState==='selected'?'focused':rawState;
  const concreteSlot=(slot:string,channel:string,selectedState=state)=>canonicalTokenPath(`theme/default/control/input/treatment/solid/intent/${intent}/${slot}/state/${selectedState}/${channel}`);
  const concreteColor=(slot:string,property:string,path:string,fallback:()=>void)=>{if(appearance.has(path))color(slot,property,path);else fallback();};
  // Field fill, value, and outline can resolve to different owners and states.
  if(plain||outline)surface('root',intent,'transparent',state,'background');
  else concreteColor('root','background',concreteSlot('container','background'),()=>surface('root',intent,'solid',state,'background'));
  const borderState=state;
  if(plain)surface('root',intent,'transparent',borderState,'border');
  else concreteColor('root','borderColor',concreteSlot('container','border',borderState),()=>surface('root',intent,'solid',borderState,'border'));
  if(outline)surface('root',intent,'transparent',state,'foreground','color');
  else concreteColor('root','color',concreteSlot('value','foreground'),()=>surface('root',intent,'solid',state,'foreground'));
  if(plain||outline)surface('placeholder',intent,'transparent',state,'foreground','color');
  else concreteColor('placeholder','color',concreteSlot('placeholder','foreground'),()=>surface('placeholder',intent,'solid',state,'foreground','color'));
  if(appearanceVariant==='primary-inverse')result.notes.push('Primary inverse uses the existing Action solid relationship; no separate Core intent is created.');
  result.notes.push('The preview uses Core Control/Input geometry. Product-specific asymmetric field insets require a separate geometry contract.');
 }
 if(id==='icon'){
  const iconSize=variant.Size;
  if(['sm','md','lg'].includes(iconSize))dimension('root','width',`component/default/archetypes/icon/size/${iconSize}/size`);
  else adapter('root','width',iconSize==='xs'?8:24,`figma:${spec.figmaId}/Size=${iconSize}`);
  result.styles.root.height=result.styles.root.width;color('root','color','theme/default/archetypes/icon/foreground');
  result.notes.push('Tone none inherits the resolved content foreground. xs/xl are fixed Figma adapter dimensions; they do not create Core size tokens.');
 }
 if(id==='card'){
  for(const channel of ['background','foreground','border'])color('root',channel==='foreground'?'color':channel==='border'?'borderColor':channel,`theme/default/archetypes/card/intent/neutral/treatment/subtle/${channel}`);
  for(const property of ['paddingInline','paddingBlock','radius'])dimension('root',property==='radius'?'borderRadius':property,`component/default/archetypes/card/size/md/${property}`);
  typography('root','body','md');typography('title','title','md');typography('body','body','md');typography('description','body','md');
  color('title','color','theme/default/archetypes/text/primary/foreground');color('description','color','theme/default/archetypes/text/tertiary/foreground');
  dimension('root','gap','component/default/archetypes/view/gap/size/md');
  adapter('root','width',384,`figma:${spec.figmaId}/WidthMode=lg`);if(variant.WidthMode==='fill')result.styles.root.width='100%';
  result.notes.push('Static Card uses Card appearance and geometry. The Figma shell currently references Modal colors and a Foundation radius; that source mismatch is not copied into the Card contract.');
 }
 if(id==='tooltip'){
  for(const channel of ['background','foreground','border'])color('root',channel==='foreground'?'color':channel==='border'?'borderColor':channel,`theme/default/archetypes/tooltip/${channel}`);
  for(const [property,slot]of Object.entries({padding:'inset',gap:'gap',borderRadius:'radius'}))dimension('root',property,`theme/default/composed/tooltip/${slot}`);
  typography('root','body','md');typography('description','body','sm');color('description','color','theme/default/archetypes/text/disabled/foreground');
  adapter('root','width',({sm:156,md:220,lg:280})[variant.WidthSize as 'sm']!,`figma:${spec.figmaId}/WidthSize=${variant.WidthSize}`);
  const shadowColor='theme/default/archetypes/elevation/low/background';color('shadow','color',shadowColor);
  const shadow=result.styles.shadow?.color;
  if(shadow){
   const path=elevationDepthPath('low');
   try{
    const depth=resolveGeometryToken([...geometry.values()],g.foundations,path,density);
    const reference=geometry.get(path)?.density?.[density]??geometry.get(path)?.reference;
    result.styles.root.boxShadow=elevationShadow(depth,shadow);
    result.dependencies.push({slot:'root',property:'shadowDepth',path,value:depth,reference,chain:[path,...reference?[reference]:[]],source:'token'});
   }catch(error){result.errors.push(String(error));}
  }
 }
 if(id!=='icon')dimension('root','borderWidth',`component/default/archetypes/separator/${id==='tooltip'?'thin':'default'}/borderWidth`);
 if(['button','input','textInput','passwordInput'].includes(id)){
  dimension('icon','width','component/default/archetypes/icon/size/md/size');result.styles.icon.height=result.styles.icon.width;
  color('focus','color','theme/default/archetypes/accessibility/focus-ring/border');
  result.styles.root['--ds-focus-ring']=result.styles.focus?.color;
  const width=dimension('focus','borderWidth','component/default/archetypes/accessibility/focusRing/borderWidth');
  const offset=dimension('focus','outlineOffset','component/default/archetypes/accessibility/focusRing/offset');
  if(result.focus){result.styles.root.outline=`${width}px solid ${result.styles.focus?.color}`;result.styles.root.outlineOffset=`${offset}px`;}
  // Preview context selects existing calibration without changing the authored axes.
  let platform=g.platform;
  if(context.platform){
   if(config.axes?.platform[context.platform])platform=resolveThemeAxes(config,{...config.axes,selection:{...config.axes.selection,platform:context.platform,density}},[]).platform;
   else{result.errors.push(`Missing platform calibration ${context.platform}`);platform=[];}
  }
  const target=platform.find(token=>token.id==='platform/interaction/minTargetSize');
  if(target)result.dependencies.push({slot:'hitTarget',property:'minSize',path:target.id,value:target.value,chain:[target.id],source:'token'});
 }
 color('stage','background','theme/default/archetypes/page/background');color('stage','color','theme/default/archetypes/text/primary/foreground');
 result.styles.root.maxWidth='100%';
 if(result.styles.placeholder)result.styles.root['--specimen-placeholder']=result.styles.placeholder.color;
 result.errors=[...new Set(result.errors)];return result;
}
