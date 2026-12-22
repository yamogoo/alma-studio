import { contractCssName, surfaceRootCssName } from '../dtcg/css';
import {recipeGeometryMatrix,type RecipeGeometryMatrix} from './recipeGeometry';
import {recipeColorMatrix,type RecipeColorMatrix} from './recipeColor';
import {previewLayers,backgroundTarget} from '../backgroundLayers';
import {backgroundEffectOwner,backgroundEffectId,backgroundBlur} from '../backgroundEffects';
import type {CSSProperties} from 'vue';
import {appearancePath,resolveGeometryToken,canonicalTokenPath,surfaceOpacityRoleId} from '../tokenArchitecture';
import {createColorMaterializer} from '../../colorMaterialization';
import {elevationDepthPath,elevationShadow} from '../elevation';
import {ICON_SIZES,SURFACE_MODEL_ROOT,SURFACE_INTENTS} from '../../semanticPath';
import type {ThemeBuilderConfig,ThemeMode} from '../domain';
import type {useThemeBuilderStore} from '../store';
import type {ComponentId,Variant} from './specifications';
import {componentSpecification,validateVariant} from './specifications';
import {resolveThemeAxes,type PlatformModeId} from '../themeAxes';
type Generated=ReturnType<typeof useThemeBuilderStore>['generated'];
export interface SpecimenDependency {slot:string;property:string;path:string;value:unknown;reference?:string;colorRef?:string;opacityRef?:string;opacity?:number;origin?:string;chain:string[];source:'token'|'figmaAdapter'}
export interface ResolvedSpecimen {recipeColor?:RecipeColorMatrix;recipeGeometry?:RecipeGeometryMatrix;styles:Record<string,CSSProperties>;dependencies:SpecimenDependency[];errors:string[];notes:string[];state:string;disabled:boolean;focus:boolean;figmaVariant?:string}
export interface SpecimenContext {linkedColors?:boolean;typography?:string;iconSize?:string|number;mode:ThemeMode;density:'default'|'compact'|'comfortable';product:string;platform?:PlatformModeId;runtimeState?:string;prominence?:'high'|'medium'|'low'}
const stateMap:Record<string,string>={press:'pressed',focus:'focused'};
/** Consumer adapter only: selects inspected contracts; all token values use existing resolvers. */
export function resolveSpecimen(id:ComponentId,variant:Variant,g:Generated,config:ThemeBuilderConfig,context:SpecimenContext):ResolvedSpecimen{
 const result:ResolvedSpecimen={styles:{root:{},icon:{},title:{},description:{},body:{},footer:{},action:{},stage:{}},dependencies:[],errors:[],notes:[],state:'default',disabled:false,focus:false};
 const spec=componentSpecification(id);
 if(validateVariant(spec,variant)!=='supported'){result.errors.push('Unsupported Figma variant combination.');return result;}
 result.figmaVariant=spec.variants.find(row=>spec.axes.every(axis=>row.selection[axis.id]===variant[axis.id]))?.nodeId;
 if(!result.figmaVariant)result.notes.push('Runtime adapter selection for the inspected Figma component set.');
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
   result.styles[slot][property as keyof CSSProperties]=(context.linkedColors ? 'var('+contractCssName(path,'color',config)+', '+value+')' : value) as never;
   if(property==='background'){
    const effectOwner=backgroundEffectOwner(path);
    if(effectOwner){
     Object.assign(result.styles[slot],previewLayers(config,g.context.appearance,backgroundTarget(path,id),result.state,g.colorRoles));
     const radius=backgroundBlur(config,g.context.appearance,effectOwner,g.foundations);
     if(radius>0){
      const effect=backgroundEffectId(effectOwner),filter=`blur(${radius}px)`;
      result.styles[slot]['--preview-backdrop-filter']=filter;
      result.dependencies.push({slot,property:'backdropFilter',path:effect,value:filter,chain:[effect],source:'token'});
     }
    }
   }
   const composition=token[`${mode}ColorValue`];
   result.dependencies.push({slot,property,path,value,reference:token[mode],colorRef:composition?.colorRef,opacityRef:composition?.opacityRef,opacity:composition?.opacityRef?materializer.resolveOpacityRatio(composition.opacityRef):undefined,origin:token[`${mode}Origin`],chain,source:'token'});
  }catch(error){result.errors.push(String(error));}
 }
 function dimension(slot:string,property:string,path:string,computedValue?:number){
  result.styles[slot]??={};
  path=pathFor(path);
  try{
   const value=computedValue??resolveGeometryToken([...geometry.values()],g.foundations,path,density);
   result.styles[slot][property as keyof CSSProperties]=`${value}px` as never;
   if(path){
    const chain=[path];
    let ref=geometry.get(path)?.density?.[density]??geometry.get(path)?.reference;
    while(ref&&!chain.includes(ref)){
     chain.push(ref);
     ref=geometry.get(ref)?.density?.[density]??geometry.get(ref)?.reference;
    }
    result.dependencies.push({slot,property,path,value,reference:chain[1],origin:geometry.get(path)?.origin,chain,source:'token'});
   }
   return value;
  }catch(error){result.errors.push(String(error));return undefined;}
 }
 function adapter(slot:string,property:string,value:number,source:string){result.styles[slot][property as keyof CSSProperties]=`${value}px` as never;result.dependencies.push({slot,property,path:source,value,chain:[source],source:'figmaAdapter'});}
 const typeStyle=context.typography ? g.typography.find(row=>row.id===context.typography) : undefined;
 function typography(slot:string,role:string,size:string,metricsSize=size){
  const row=typeStyle??g.typography.find(row=>row.role===role&&row.size===size);
  if(!row){result.errors.push(`Missing typography ${role}-${size}`);return;}
  const metrics=(typeStyle||metricsSize===size)?row:g.typography.find(row=>row.role===role&&row.size===metricsSize);
  if(!metrics){result.errors.push(`Missing typography ${role}-${metricsSize}`);return;}
  const fields={fontFamily:row.fontFamily,fontSize:metrics.fontSize,lineHeight:metrics.lineHeight,fontWeight:row.fontWeight,letterSpacing:row.letterSpacing};
  result.styles[slot]={...result.styles[slot],...fields,fontSize:metrics.fontSize+'px',lineHeight:metrics.lineHeight+'px',letterSpacing:row.letterSpacing+'px'};
  for(const [property,value]of Object.entries(fields)){
   const path=property==='fontSize'||property==='lineHeight'?metrics.id:row.id;
   result.dependencies.push({slot,property,path,value,chain:[path],source:'token'});
  }
 }
 function rootOpacity(treatment:string,state:string){
  const path=surfaceOpacityRoleId(treatment,state,'root');
  const role=config.opacity.find(role=>role.id===path);
  if(!role)return;
  try{
   const value=materializer.resolveOpacityRatio(path);
   result.styles.root.opacity=context.linkedColors?`var(${surfaceRootCssName(treatment,state)}, ${value})`:value;
   result.dependencies.push({slot:'root',property:'opacity',path,value,reference:role.reference,chain:[path,role.reference],source:'token'});
  }catch(error){result.errors.push(String(error));}
 }
 function surface(slot:string,intent:string,treatment:string,state:string,channel:string,css:string=channel==='foreground'?'color':channel==='border'?'borderColor':channel){
  const prominence='low';
  const archetype=`${SURFACE_MODEL_ROOT}/intent/${intent}/treatment/${treatment}/prominence/${prominence}/state/${state}/${channel}`;
  color(slot,css,archetype);
 }
 function control(size:string,concrete:'button'|'input'){
  const insets=concrete==='button'?{
   paddingInlineStart:variant.InsetInlineStart==='default'?'paddingInline':'paddingBlock',
   paddingInlineEnd:variant.InsetInlineEnd==='default'?'paddingInline':'paddingBlock',
  }:{paddingInline:'paddingInline'};
  for(const [css,property]of Object.entries({minHeight:'height',...insets,paddingBlock:'paddingBlock',gap:'gap',borderRadius:'radius'})){
   if(property==='radius'&&variant.RadiusStrategy==='full'){
    dimension('root',css,'radius/full');
    continue;
   }
   const ownerSize=concrete==='button'&&property==='radius'&&size==='md'?'lg':size;
   const flat=`component/default/control/${concrete}/size/${ownerSize}/${property}`,nested=`component/default/control/${concrete}/control/size/${ownerSize}/${property}`;
   const value=dimension('root',css,geometry.has(flat)?flat:geometry.has(nested)?nested:`component/default/archetypes/control/size/${ownerSize}/${property}`);
   if(property==='height'&&value!==undefined)result.styles.root.height=`${value}px`;
  }
  if(variant.RadiusStrategy==='harmonic')result.notes.push(concrete==='button'
   ? 'A standalone button uses its system radius. Nested buttons derive the radius from their parent.'
   : 'The inspected radius token is the system fallback. The nested control resolves its radius from the parent radius and inset.');
 }
 const rawState=variant.Disabled==='true'||variant.State==='disabled'?'disabled':context.runtimeState??stateMap[variant.State]??variant.State??'default';
 result.state=rawState;result.disabled=rawState==='disabled';result.focus=rawState==='focused'||variant.State==='selected'&&id!=='button';
 const size=variant.Size??'md';
 if(product==='default' && (id==='button'||id==='input')){
  try{
   const tokens=[...geometry.values()];
   result.recipeGeometry=recipeGeometryMatrix(id,variant,density,g.context.appearance,
    id==='input' && rawState==='selected'?'focused':rawState,config,geometry,
    path=>resolveGeometryToken(tokens,g.foundations,path,density));
   for(const cell of result.recipeGeometry?.cells??[]){
    const {path,value}=cell;
    if(cell.slot==='icon' && context.iconSize!==undefined)continue;
    const slot=cell.group==='Focus'?'focus':cell.slot;
    const property=['outlineWidth','strokeWidth'].includes(cell.property)?'borderWidth':cell.property;
    dimension(slot,property,path,value);
   }
  }catch(error){result.errors.push(String(error));}
 }
 function recipeColors(component:'input'|'button',state:string){
  const matrix=recipeColorMatrix(component,variant,density,g.context.appearance,new Set(appearance.keys()),config);
  result.recipeColor=matrix;
  const row=matrix.rows.find(row=>row.when.state===state);
  if(row?.when.treatment)rootOpacity(row.when.treatment,state);
  for(const cell of row?.cells??[]){
   if(cell.property==='outlineColor')continue; // The focus slot is also inspected at rest.
   color(cell.slot,cell.property==='strokeColor'?'borderColor':cell.property,cell.token);
  }
 }
 if(id==='button'){
  const intent=variant.Intent;
  if(!(SURFACE_INTENTS as readonly string[]).includes(intent)){result.errors.push(`Figma Button intent ${intent} has no declared Surface token contract. Define a product/adapter mapping before previewing it.`);return result;}
  if(!result.recipeGeometry)control(size,'button');
  recipeColors(id,rawState);
  // The UI kit Button uses label-md throughout, with only XL metrics enlarged.
  typography('root','label','md',size==='xl'?'lg':'md');
  if(!['default','disabled',...spec.axes.find(a=>a.id==='State')!.values.map(v=>stateMap[v]??v)].includes(rawState))result.errors.push(`Unsupported Button state ${rawState}`);
 }
 if(['input','textInput','passwordInput'].includes(id)){
  if(!result.recipeGeometry)control(size,'input');
  typography('root','label','md');
  adapter('root','width',id==='passwordInput'?183:134,`figma:${result.figmaVariant??spec.figmaId}/width`);
  const appearanceVariant=id==='input'?variant.Variant:variant.IsError==='true'?'error-outline':variant.IsSuccess==='true'?'success-outline':variant.Intent;
  const state=rawState==='selected'?'focused':rawState;
  if(id==='input'){
   recipeColors(id,state);
  }else{
   const intent=appearanceVariant==='error-outline'?'danger':appearanceVariant==='warning-outline'?'warning':appearanceVariant==='success-outline'?'success':'action';
   const plain=appearanceVariant==='plain',outline=appearanceVariant.endsWith('-outline');
   rootOpacity(plain||outline?'transparent':'solid',state);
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
  }
  if(appearanceVariant==='primary-inverse')result.notes.push('Primary inverse uses the primary Input recipe.');
  result.notes.push('The preview uses Core Control/Input geometry. Product-specific asymmetric field insets require a separate geometry contract.');
 }
 function iconDimension(slot:string,iconSize:string|number){
  if(typeof iconSize==='number'){
   result.styles[slot].width=iconSize+'px';
   result.notes.push('Fixed icon size · '+iconSize+'px');
  }else if(iconSize.startsWith('sizing/')){
   dimension(slot,'width',iconSize);
  }else{
   const concrete=`component/default/primitive/icon/size/${iconSize}/size`;
   const path=geometry.has(pathFor(concrete))?concrete:`component/default/archetypes/icon/size/${iconSize}/size`;
   dimension(slot,'width',path);
  }
 }
 if(id==='icon'){
  const iconSize=variant.Size;
  if(ICON_SIZES.some(value=>value===iconSize))iconDimension('root',iconSize);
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
 if(!result.recipeGeometry && id!=='icon')dimension('root','borderWidth',`component/default/archetypes/separator/${id==='tooltip'?'thin':'default'}/borderWidth`);
 if(['button','input','textInput','passwordInput'].includes(id)){
  if(context.iconSize!==undefined)iconDimension('icon',context.iconSize);
  else if(!result.recipeGeometry)dimension('icon','width','component/default/archetypes/icon/size/md/size');
  if(!result.recipeGeometry||context.iconSize!==undefined)result.styles.icon.height=result.styles.icon.width;
  const ring=result.recipeColor?.rows.find(row=>row.when.state==='focused')?.cells.find(cell=>cell.property==='outlineColor');
  color('focus','color',ring?.token??'theme/default/archetypes/accessibility/focusRing/border');
  result.styles.root['--ds-focus-ring']=result.styles.focus?.color;
  if(!result.recipeGeometry){
   dimension('focus','borderWidth','component/default/archetypes/accessibility/focusRing/borderWidth');
   dimension('focus','outlineOffset','component/default/archetypes/accessibility/focusRing/offset');
  }
  if(result.focus){
   result.styles.root.outline=`${result.styles.focus.borderWidth} solid ${result.styles.focus.color}`;
   result.styles.root.outlineOffset=result.styles.focus.outlineOffset;
  }
  // Preview context selects existing calibration without changing the authored axes.
  let platform=g.platform;
  if(context.platform){
   if(config.axes?.platform[context.platform])platform=resolveThemeAxes(config,{...config.axes,selection:{...config.axes.selection,platform:context.platform,density}},[]).platform;
   else{result.errors.push(`Missing platform calibration ${context.platform}`);platform=[];}
  }
  const target=platform.find(token=>token.id==='platform/interaction/minTargetSize');
  if(target)result.dependencies.push({slot:'hitTarget',property:'minSize',path:target.id,value:target.value,chain:[target.id],source:'token'});
 }
 color('stage','color','theme/default/archetypes/text/primary/foreground');
 result.styles.root.maxWidth='100%';
 if(result.styles.placeholder)result.styles.root['--specimen-placeholder']=result.styles.placeholder.color;
 result.errors=[...new Set(result.errors)];return result;
}
