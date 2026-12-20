import {catalogEntries,type CatalogId} from './catalog/entries';
import fixture from '../fixtures/workbench-figma-components.json';
import {CONTROL_SIZES} from '../../semantic-path';
import type {DensityModeId,PlatformModeId,ThemeConfiguration} from '../theme-axes';

/** Versioned Vue consumer knowledge. These records never register Core tokens. */
export type ComponentId='button'|'input'|'textInput'|'passwordInput'|'icon'|'tooltip'|'card';
export type Variant=Record<string,string>;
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
 const direct={...selection,[axis]:value};if(validateVariant(spec,direct)==='supported')return {selection:direct,adjusted:[]};
 const candidates=spec.variants.map(item=>({...item,selection:{...item.selection,...Object.fromEntries((spec.adapterAxes??[]).filter(extension=>extension.values.includes(direct[extension.id])).map(extension=>[extension.id,direct[extension.id]]))}})).filter(item=>item.selection[axis]===value).map((item,index)=>({item,index,score:spec.axes.filter(a=>a.id!==axis&&selection[a.id]===item.selection[a.id]).length})).sort((a,b)=>b.score-a.score||a.index-b.index);
 if(!candidates.length)throw new Error(`Unsupported ${axis}: ${value}`);
 const next={...candidates[0].item.selection};
 return {selection:next,adjusted:spec.axes.filter(a=>a.id!==axis&&next[a.id]!==selection[a.id]).map(a=>a.id)};
}
export interface SpecimenContent {label:string;value:string;placeholder:string;title:string;description:string;body:string;footer:string;glyph:string;weight:string;appearance:string;leading:boolean;trailing:boolean;showLabel:boolean;actions:boolean;header:boolean;showFooter:boolean;open:boolean}
export function defaultContent():SpecimenContent{return {label:'Button',value:'',placeholder:'Enter a value',title:'Card title',description:'Supporting description',body:'Content',footer:'Footer',glyph:'dashedCircle',weight:'300',appearance:'outline',leading:true,trailing:true,showLabel:true,actions:false,header:true,showFooter:true,open:false};}
export interface WorkbenchPreferences {id:CatalogId;variants:Partial<Record<ComponentId,Variant>>;natural:boolean;background:'page'|'canvas'|'panel';zoom:number;product:string;density?:DensityModeId;platform?:PlatformModeId}
/** Migrate only local preview preferences; editable token configuration is untouched. */
function migrateButtonSelection(selection:Variant,prominence:unknown):Variant {
 const next={...selection};
 if(next.Appearance!==undefined){next.Treatment??=next.Appearance;delete next.Appearance;}
 next.Prominence??=['high','medium','low'].includes(String(prominence))?String(prominence):next.Intent==='actionLight'?'medium':'high';
 if(next.Intent==='primary'||next.Intent==='actionLight')next.Intent='action';
 if(next.State==='press')next.State='pressed';if(next.State==='focus')next.State='focused';
 return next;
}
export function readWorkbenchPreferences(context?:Pick<ThemeConfiguration,'density'|'platform'>):WorkbenchPreferences{
 const defaults:WorkbenchPreferences={id:'button',variants:{},natural:true,background:'page',zoom:1,product:'default',density:context?.density,platform:context?.platform};
 try{const raw=JSON.parse(localStorage.getItem('alma.components.v1')??'{}');const spec=catalogEntries.find(s=>s.id===raw.id);const variants:WorkbenchPreferences['variants']={};for(const entry of COMPONENT_SPECIFICATIONS){const stored=raw.variants?.[entry.id];if(!stored)continue;const selection=entry.id==='button'?migrateButtonSelection(stored,raw.prominence):stored;if(validateVariant(entry,selection)==='supported')variants[entry.id]=selection;}return {...defaults,id:spec?.id??defaults.id,variants,natural:raw.natural!==false,background:['page','canvas','panel'].includes(raw.background)?raw.background:'page',zoom:[.75,1,1.25,1.5].includes(raw.zoom)?raw.zoom:1,product:typeof raw.product==='string'?raw.product:'default',density:['default','compact','comfortable'].includes(raw.density)?raw.density:defaults.density,platform:['web','desktop','mobile','hmi'].includes(raw.platform)?raw.platform:defaults.platform};}catch{return defaults;}
}
