import {generateScale,providerPin,validateProviders,type ColorScaleProvider,type ScaleInput,type ScaleMode,type ScaleResult} from './colorScaleProvider.js'

export interface OriginalColor {
 id:string
 name:string
 hex:string
 label?:string
 description?:string
 referenceOnly?:boolean
 role:string
}
export interface ScaleRecipe {
 provider:ReturnType<typeof providerPin>
 mode:ScaleMode
 inputs:Record<string,string>
 parameters:ScaleInput['parameters']
}
export interface ScaleSnapshot {
 recipe?:ScaleRecipe
 fingerprint?:string
 generated:ScaleResult
 overrides:Record<string,string>
}
export interface ReferenceScale {
 id:string
 key:string
 label:string
 // An empty scope applies to the whole project. Appearance IDs are explicit.
 scopes:Record<string,ScaleSnapshot>
}
export interface ColorLibrary {
 sources:OriginalColor[]
 referenceScales?:{version:1;scales:ReferenceScale[]}
}
// Classic may expose two source IDs with the same palette name.
export const originalPath=(source:OriginalColor)=>'seed/'+source.id
export const scalePath=(scale:ReferenceScale,key:string)=>'scale/'+scale.key+'/'+key
const hex=/^#[a-f\d]{6}$/i
const clone=<T>(value:T):T=>JSON.parse(JSON.stringify(value))
const normalize=(value:string)=>value.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,'-')
const valid=(value:string)=>/^[a-z][a-z0-9-]*$/.test(value)&&!(value in Object.prototype)
function ensure(values:ColorLibrary){
 return (values.referenceScales??={version:1,scales:[]}).scales
}
function getScale(values:ColorLibrary,id:string){
 const scale=values.referenceScales?.scales.find(item=>item.id===id)
 if(!scale)throw Error('Unknown reference scale '+id)
 return scale
}
export function addOriginal(colors:ColorLibrary,name:string,value:string,description=''){
 const key=normalize(name)
 if(!valid(key)||!hex.test(value)||colors.sources.some(source=>normalize(source.name)===key||normalize(source.label??source.name)===key))
  throw Error('Choose a unique source name and a six-digit HEX color')
 const source={id:crypto.randomUUID(),name:key,label:name.trim(),description,hex:value,role:'none',referenceOnly:true}
 ensure(colors)
 colors.sources.push(source)
 return source
}
export function nativeEntries(result:ScaleResult){
 return Object.entries(result.families).flatMap(([family,entries])=>Object.entries(entries).map(([key,value])=>({
  key:family+'/'+key,value
 })))
}
export function effectiveSteps(entry:ScaleSnapshot){
 return nativeEntries(entry.generated).map(({key,value})=>({key,value:entry.overrides[key]??value,generated:value}))
}
function request(colors:ColorLibrary,recipe:ScaleRecipe):ScaleInput{
 const inputs=Object.fromEntries(Object.entries(recipe.inputs).map(([name,id])=>{
  const sources=colors.sources.filter(item=>item.id===id)
  if(sources.length!==1||!hex.test(sources[0].hex))throw Error('Missing or ambiguous source '+id)
  return [name,sources[0].hex]
 }))
 return {mode:recipe.mode,inputs,parameters:recipe.parameters}
}
const fingerprint=(recipe:ScaleRecipe,input:ScaleInput)=>JSON.stringify([recipe.provider,recipe.inputs,input])
export function scaleStatus(colors:ColorLibrary,entry:ScaleSnapshot,providers?:readonly ColorScaleProvider[]){
 const recipe=entry.recipe
 if(!recipe)return {state:'manual' as const,stale:false}
 const provider=providers?.find(item=>item.id===recipe.provider.id)
 const state=providers===undefined?'committed':!provider?'missing':
  Object.entries(providerPin(provider)).every(([key,value])=>recipe.provider[key as keyof ScaleRecipe['provider']]===value)?'available':'incompatible'
 try{return {state,stale:entry.fingerprint!==fingerprint(recipe,request(colors,recipe))}}
 catch{return {state:'missing input' as const,stale:true}}
}
export type ScaleDraft={id?:string;label:string;scope:string}&(
 {manual:Record<string,string>}|{provider:string;mode:ScaleMode;inputs:Record<string,string>;parameters:ScaleInput['parameters']})
export type ScaleReview={before:string;scale:ReferenceScale;scope:string;removed:string[];lostOverrides:string[];previous?:ScaleSnapshot}
const cache=new WeakMap<ColorScaleProvider,Map<string,ScaleResult>>()
function compute(colors:ColorLibrary,recipe:ScaleRecipe,provider:ColorScaleProvider,scope:string):ScaleSnapshot{
 const input=request(colors,recipe)
 const signature=fingerprint(recipe,input)
 const key=JSON.stringify([scope,signature])
 const entries=cache.get(provider)??new Map<string,ScaleResult>()
 if(!entries.has(key)){
  const result=generateScale(provider,clone(input))
  if(entries.size>=64)entries.delete(entries.keys().next().value!)
  entries.set(key,result)
  cache.set(provider,entries)
 }
 return {recipe:clone(recipe),fingerprint:signature,generated:clone(entries.get(key)!),overrides:{}}
}
export function reviewScale(colors:ColorLibrary,draft:ScaleDraft,providers:readonly ColorScaleProvider[]=[]):ScaleReview{
 validateProviders(providers)
 const label=draft.label.trim()
 const key=normalize(label)
 if(!label||draft.scope in Object.prototype)throw Error('Invalid scale name or scope')
 const existing=draft.id?getScale(colors,draft.id):undefined
 if(!existing&&(!valid(key)||colors.referenceScales?.scales.some(row=>row.key===key)))
  throw Error('Choose a unique scale name')
 const scale:ReferenceScale=existing?clone(existing):{id:crypto.randomUUID(),key,label,scopes:{}}
 const previous=scale.scopes[draft.scope]
 let next:ScaleSnapshot
 if('manual' in draft){
  if(!Object.keys(draft.manual).length||Object.entries(draft.manual).some(([key,color])=>!(/^[a-z0-9][a-z0-9-]*$/i.test(key))||key in Object.prototype||!hex.test(color)))
   throw Error('Provide unique manual steps and valid HEX colors')
  next={generated:{families:{manual:clone(draft.manual)}},overrides:{}}
 }else{
  const provider=providers.find(item=>item.id===draft.provider)
  if(!provider)throw Error('Install and register '+draft.provider+' before generating')
  next=compute(colors,{provider:providerPin(provider),mode:draft.mode,inputs:draft.inputs,parameters:draft.parameters},provider,draft.scope)
 }
 const keys=nativeEntries(next.generated).map(item=>item.key)
 for(const [id,entry] of Object.entries(scale.scopes)){
  if(id!==draft.scope&&JSON.stringify(nativeEntries(entry.generated).map(item=>item.key))!==JSON.stringify(keys))
   throw Error('Review key changes across all appearances before replacing this scale')
 }
 const removed=previous?nativeEntries(previous.generated).map(row=>row.key).filter(item=>!keys.includes(item)):[]
 for(const [id,value] of Object.entries(previous?.overrides??{}))if(keys.includes(id))next.overrides[id]=value
 scale.label=label
 scale.scopes[draft.scope]=next
 return {before:JSON.stringify(colors),scale,scope:draft.scope,previous,removed,
  lostOverrides:removed.filter(id=>previous?.overrides[id]!==undefined)}
}
export function applyScale(colors:ColorLibrary,review:ScaleReview,consumers?:unknown,discardOverrides=false){
 if(JSON.stringify(colors)!==review.before)throw Error('Colors changed. Review the scale again.')
 if(review.removed.length){
  if(consumers==null)throw Error('Review dependencies before removing steps')
  const data=colorConsumers(consumers,review.removed.map(key=>scalePath(review.scale,key)))
  for(const key of review.removed){
   const path=scalePath(review.scale,key)
   if(data.length&&colorConsumers(consumers,[path]).length)throw Error('Replace references to '+path+' before removal')
  }
  if(review.lostOverrides.length&&!discardOverrides)throw Error('Confirm removal of authored overrides')
 }
 const scales=ensure(colors)
 const index=scales.findIndex(item=>item.id===review.scale.id)
 scales.splice(index<0?scales.length:index,index<0?0:1,clone(review.scale))
}
export function overrideStep(colors:ColorLibrary,id:string,scope:string,key:string,value?:string){
 const entry=getScale(colors,id).scopes[scope]
 if(!entry||!nativeEntries(entry.generated).some(row=>row.key===key)||value!==undefined&&!hex.test(value))
  throw Error('Choose a valid step and color')
 if(value===undefined)delete entry.overrides[key]
 else entry.overrides[key]=value
}
export function makeManual(colors:ColorLibrary,id:string,scope:string){
 const scale=getScale(colors,id)
 const entry=scale.scopes[scope]
 if(!entry)throw Error('Select an existing scale appearance')
 const families=clone(entry.generated.families)
 for(const {key,value} of effectiveSteps(entry)){
  const [family,step]=key.split('/')
  families[family][step]=value
 }
 scale.scopes[scope]={generated:{families},overrides:{}}
}
export function changeOriginal(colors:ColorLibrary,id:string,value:string,providers:readonly ColorScaleProvider[]){
 validateProviders(providers)
 const candidate=clone(colors)
 const source=candidate.sources.find(row=>row.id===id)
 if(!source||!hex.test(value))throw Error('Choose a valid original color')
 source.hex=value
 for(const scale of candidate.referenceScales?.scales??[])for(const [scope,entry] of Object.entries(scale.scopes)){
  const recipe=entry.recipe
  if(!recipe||!Object.values(recipe.inputs).includes(id))continue
  const status=scaleStatus(colors,entry,providers)
  if(status.state!=='available'||status.stale)continue
  const provider=providers.find(item=>item.id===recipe.provider.id)!
  const refreshed=compute(candidate,recipe,provider,scope)
  if(JSON.stringify(nativeEntries(entry.generated).map(item=>item.key))!==JSON.stringify(nativeEntries(refreshed.generated).map(item=>item.key)))
   throw Error('Review changed scale keys before editing this source')
  scale.scopes[scope]={...refreshed,overrides:entry.overrides}
 }
 colors.sources=candidate.sources
 if(candidate.referenceScales)colors.referenceScales=candidate.referenceScales
}

// Inspect persisted bindings, including inactive appearances and external recipes.
// Match whole path segments so step 1 never claims consumers of step 10.
export function colorConsumers(document:unknown,paths:readonly string[]){
 const hits=new Set<string>()
 if(!paths.length)return []
 const targets=new Set(paths.map(path=>path.replaceAll('.','/')))
 function visit(value:unknown,location:string){
  if(typeof value==='string'){
   for(const part of value.split(/[^a-zA-Z0-9_./-]+/)){
    const segments=part.replaceAll('.','/').split('/')
    for(let i=0;i<segments.length;i++){
     if(targets.has(segments.slice(i).join('/'))){hits.add(location);break}
    }
   }
  }else if(value&&typeof value==='object'){
   for(const [key,item] of Object.entries(value)){
    const path=location?location+'.'+key:key
    visit(key,path)
    visit(item,path)
   }
  }
 }
 visit(document,'')
 return [...hits]
}
export function removeReferenceScale(colors:ColorLibrary,id:string,document:unknown,baseline:string){
 if(document==null||baseline!==JSON.stringify(document))throw Error('Review current dependencies before removal')
 const scale=getScale(colors,id)
 const paths=Object.values(scale.scopes).flatMap(entry=>nativeEntries(entry.generated).map(step=>scalePath(scale,step.key)))
 if(colorConsumers(document,paths).length)throw Error('Replace references to '+scale.key+' before removal')
 colors.referenceScales!.scales.splice(colors.referenceScales!.scales.indexOf(scale),1)
}
