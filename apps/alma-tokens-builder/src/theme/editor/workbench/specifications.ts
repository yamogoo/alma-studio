import {catalogEntries,type CatalogId} from './catalog/entries';
import type {ButtonInset,RadiusStrategy} from '@alma-tokens/ds-vue';
import fixture from '../fixtures/workbenchFigmaComponents.json';
import {inputAxes, inputDefaults} from '@alma-tokens/tokens/recipe-facets';
import {CONTROL_SIZES} from '../../semanticPath';
import type {DensityModeId,PlatformModeId,ThemeConfiguration} from '../themeAxes';

/** Versioned Vue consumer knowledge. These records never register Core tokens. */
export type ComponentId='button'|'input'|'textInput'|'passwordInput'|'icon'|'tooltip'|'card';
export type Variant=Record<string,string> & {RadiusStrategy?:RadiusStrategy;InsetInlineStart?:ButtonInset;InsetInlineEnd?:ButtonInset};
export interface ComponentSpecification {
 id:ComponentId;name:string;category:string;figmaId:string;axes:{id:string;values:string[]}[];
 variants:{nodeId:string;selection:Variant}[];defaults:Variant;slots:string[];
 adapterAxes?:{id:string;values:string[];source:string}[];
}
const definitions:[ComponentId,string,string,string[]][]=[
 ['button','Button','Control',['label','leadingIcon','trailingIcon']],
 ['input','Input','Field foundation',['value','leadingIcon','trailingIcon','actions']],
 ['textInput','TextInput','Text field',['value','actions']],
 ['passwordInput','PasswordInput','Text field',['value','visibility']],
 ['icon','Icon','Symbol',['glyph']],['tooltip','Tooltip','Overlay',['trigger','title','description']],
 ['card','Card','Static surface',['header','content','footer','actions']],
];
function inputVariantIntent(variant:string){
 return variant==='plain'?'plain':inputDefaults.intent;
}
function inputVariantTreatment(variant:string){
 return variant==='plain'||variant?.endsWith('-outline')?'transparent':inputDefaults.treatment;
}
function variantDefault(properties:Record<string,unknown>,key:string):string {
 const property=properties[key];
 if(!property||typeof property!=='object'||!('defaultValue' in property))throw new Error(`Missing Figma variant default: ${key}`);
 return String(property.defaultValue);
}
function variantValues(properties:Record<string,unknown>,key:string):string[] {
 const property=properties[key];
 if(!property||typeof property!=='object'||!('variantOptions' in property)||!Array.isArray(property.variantOptions)||!property.variantOptions.every(value=>typeof value==='string'))throw new Error(`Missing Figma variant options: ${key}`);
 return [...property.variantOptions];
}
export const COMPONENT_SPECIFICATIONS:ComponentSpecification[]=definitions.map(([id,name,category,slots],index)=>{
 const source=fixture.components[index];
 const spec:ComponentSpecification={id,name,category,slots,figmaId:source.id,
  axes:source.axes.map(id=>({id,values:variantValues(source.properties,id)})),
  variants:source.variants.map(row=>({nodeId:row[0],selection:Object.fromEntries(source.axes.map((key,index)=>[key,row[index+1]]))})),
  defaults:Object.fromEntries(source.axes.map(key=>[key,variantDefault(source.properties,key)]))};
 if(['button','input','textInput','passwordInput'].includes(id)){
  const size=spec.axes.find(axis=>axis.id==='Size'),values=size?CONTROL_SIZES.filter(value=>!size.values.includes(value)):[...CONTROL_SIZES];
  if(size)size.values.push(...values);else{spec.axes.push({id:'Size',values:[...CONTROL_SIZES]});spec.defaults.Size='md';}
  spec.adapterAxes=[{id:'Size',values,source:'Core 43 Control geometry; not an authored Figma variant'}];
  if(id==='button'||id==='input'){
   const strategies:RadiusStrategy[]=['system','full','harmonic'];
   const radius=spec.axes.find(axis=>axis.id==='RadiusStrategy');
   const extra=strategies.filter(value=>!radius?.values.includes(value));
   if(radius)radius.values.push(...extra);
   else{
    spec.axes.push({id:'RadiusStrategy',values:strategies});
    spec.defaults.RadiusStrategy='system';
    // Existing Input nodes represent the system shape. Keep their Figma links.
    for(const row of spec.variants)row.selection.RadiusStrategy='system';
   }
   spec.adapterAxes.push({id:'RadiusStrategy',values:extra,source:'Vue control radius strategy'});
  }
  if(id==='input'){
   for(const [axis,key] of [['Intent','intent'],['Treatment','treatment'],['Prominence','prominence']] as const){
    const values=[...inputAxes[key]];
    spec.axes.push({id:axis,values});
    spec.defaults[axis]=inputDefaults[key];
    spec.adapterAxes.push({id:axis,values,source:'Vue Input surface '+key});
   }
   for(const {selection} of spec.variants){
    selection.Intent=inputVariantIntent(selection.Variant);
    selection.Treatment=inputVariantTreatment(selection.Variant);
    selection.Prominence=inputDefaults.prominence;
   }
  }
  if(id==='button'){
   for(const axis of ['InsetInlineStart','InsetInlineEnd'] as const){
    const values:ButtonInset[]=['default','insetVertical'];
    spec.axes.push({id:axis,values});
    spec.defaults[axis]='insetVertical';
    for(const row of spec.variants)row.selection[axis]='insetVertical';
    spec.adapterAxes.push({id:axis,values:['default'],source:'Vue Button inline padding'});
   }
  }
 }
 return spec;
});
export const componentSpecification=(id:ComponentId)=>COMPONENT_SPECIFICATIONS.find(spec=>spec.id===id)!;
export const figmaLink=(nodeId:string)=>`https://www.figma.com/design/${fixture.fileKey}/Core-DS?node-id=${nodeId.replace(':','-')}`;
export function validateVariant(spec:ComponentSpecification,selection:Variant):'supported'|'invalid'|'unsupported'{
 if(Object.keys(selection).some(key=>!spec.axes.some(axis=>axis.id===key))||spec.axes.some(axis=>!axis.values.includes(selection[axis.id])))return 'invalid';
 return spec.variants.some(variant=>spec.axes.every(axis=>variant.selection[axis.id]===selection[axis.id]||spec.adapterAxes?.some(extension=>extension.id===axis.id&&extension.values.includes(selection[axis.id]))))?'supported':'unsupported';
}
/** Explicit edit wins; retain the largest number of other axes, tie-break by source order. */
export function changeVariant(spec:ComponentSpecification,selection:Variant,axis:string,value:string){
 if(!spec.axes.some(item=>item.id===axis&&item.values.includes(value)))throw new Error(`Invalid ${axis}: ${value}`);
 const direct={...selection,[axis]:value};
 if(spec.id==='input' && axis==='Variant'){
  if(selection.Treatment===inputVariantTreatment(selection.Variant))direct.Treatment=inputVariantTreatment(value);
  if(selection.Intent===inputVariantIntent(selection.Variant))direct.Intent=inputVariantIntent(value);
 }
 if(validateVariant(spec,direct)==='supported')return {selection:direct,adjusted:[]};
 const candidates=spec.variants.map(item=>({...item,selection:{...item.selection,...Object.fromEntries((spec.adapterAxes??[]).filter(extension=>extension.values.includes(direct[extension.id])).map(extension=>[extension.id,direct[extension.id]]))}})).filter(item=>item.selection[axis]===value).map((item,index)=>({item,index,score:spec.axes.filter(a=>a.id!==axis&&selection[a.id]===item.selection[a.id]).length})).sort((a,b)=>b.score-a.score||a.index-b.index);
 if(!candidates.length)throw new Error(`Unsupported ${axis}: ${value}`);
 const next={...candidates[0].item.selection};
 return {selection:next,adjusted:spec.axes.filter(a=>a.id!==axis&&next[a.id]!==selection[a.id]).map(a=>a.id)};
}
export interface SpecimenContent {label:string;value:string;placeholder:string;title:string;description:string;body:string;footer:string;glyph:string;leadingGlyph?:string;trailingGlyph?:string;weight:string;appearance:string;leading:boolean;trailing:boolean;showLabel:boolean;actions:boolean;header:boolean;showFooter:boolean;open:boolean}
export function defaultContent():SpecimenContent{return {label:'Button',value:'',placeholder:'Enter a value',title:'Card title',description:'Supporting description',body:'Content',footer:'Footer',glyph:'dashedCircle',weight:'300',appearance:'outline',leading:true,trailing:true,showLabel:true,actions:false,header:true,showFooter:true,open:false};}
export const SPECIMEN_BACKGROUNDS = ['checker', 'default', 'page', 'view', 'canvas', 'card', 'panel', 'sidebar'] as const;
export interface WorkbenchPreferences {id:CatalogId;variants:Partial<Record<ComponentId,Variant>>;background:typeof SPECIMEN_BACKGROUNDS[number];zoom:number;product:string;density?:DensityModeId;platform?:PlatformModeId}
/** Migrate only local preview preferences; editable token configuration is untouched. */
function migrateButtonSelection(selection:Variant,prominence:unknown):Variant {
 const next={...selection};
 next.InsetInlineStart??='insetVertical';
 next.InsetInlineEnd??='insetVertical';
 if(next.Appearance!==undefined){next.Treatment??=next.Appearance;delete next.Appearance;}
 next.Prominence??=['high','medium','low'].includes(String(prominence))?String(prominence):next.Intent==='actionLight'?'medium':'high';
 if(next.Intent==='primary'||next.Intent==='actionLight')next.Intent='action';
 if(next.State==='press')next.State='pressed';if(next.State==='focus')next.State='focused';
 return next;
}
export function readWorkbenchPreferences(context?:Pick<ThemeConfiguration,'density'|'platform'>):WorkbenchPreferences{
 const defaults:WorkbenchPreferences={id:'button',variants:{},background:'checker',zoom:1,product:'default',density:context?.density,platform:context?.platform};
 try{
  const raw=JSON.parse(localStorage.getItem('alma.components.v1')??'{}');
  const spec=catalogEntries.find(s=>s.id===raw.id);
  const variants:WorkbenchPreferences['variants']={};
  for(const entry of COMPONENT_SPECIFICATIONS){
   const stored=raw.variants?.[entry.id];
   if(!stored)continue;
   const selection=entry.id==='button'?migrateButtonSelection(stored,raw.prominence):
    entry.id==='input'?{RadiusStrategy:entry.defaults.RadiusStrategy,Prominence:entry.defaults.Prominence,
     Intent:inputVariantIntent(stored.Variant),...stored,
     Treatment:stored.Treatment && stored.Treatment!=='opaque'?stored.Treatment:inputVariantTreatment(stored.Variant??'primary')}:stored;
   // Older interactive previews retained the last pinned state behind the Natural option.
   if(raw.natural===true && entry.defaults.State==='default')selection.State='default';
   if(validateVariant(entry,selection)==='supported')variants[entry.id]=selection;
  }
  return {...defaults,id:spec?.id??defaults.id,variants,background:SPECIMEN_BACKGROUNDS.find(value=>value===raw.background)??defaults.background,zoom:[.75,1,1.25,1.5].includes(raw.zoom)?raw.zoom:1,product:typeof raw.product==='string'?raw.product:'default',density:['default','compact','comfortable'].includes(raw.density)?raw.density:defaults.density,platform:['web','desktop','mobile','hmi'].includes(raw.platform)?raw.platform:defaults.platform};
 }catch{return defaults;}
}
