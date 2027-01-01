import {prepareRegistry} from './package'
import {tokenQuery} from './interoperability'
import {readRegistry} from './registry'
import type {FunctionLibrary} from '../functions'
import {assertCurrentCore} from '@alma-tokens/tokens/recipe-facets'
import {finiteHexColor} from '../../colorMaterialization'
import {generateColors,generateColorRoles,type ThemeBuilderConfig as Config} from '../domain'
import {metaColors,metaAppearances,metaColorPath,boundMeta} from '../metaColors'
import {calculationPatterns} from './patterns'
import {flatten,put,stableJson} from './graph'
import type {Document,Token,Registry} from './types'
import * as model from './authoredModel'
import {makeAuthoredToken,authoringModes,editableSubset} from './authoredModel'
export * from './authoredModel'

export type AuthoringContext=model.AuthoringContext & {registry?:()=>Registry}
/** Only a configured host can supply registry inputs. Keep the resolver data-only. */
export function sourceContext(context:AuthoringContext):model.AuthoringContext{
 const load=context.registry
 if(!load)return context
 return {...context,external:function*(external,mode,density):Generator<[string,Token]>{
   const registry=load()
   const query=tokenQuery(prepareRegistry({...registry,authored:undefined,authoredWeb:undefined},{prefix:'alma'}),{
    ...mode&&{appearance:mode},...density&&{density}
   })
   for(const id of external){
    let row
    try{row=query({canonicalId:id})}catch(e){throw Error('Unavailable computation source '+id+' · '+String(e))}
    if(!('canonicalId' in row)||!['dimension','duration','color','number'].includes(row.valueType))
     throw Error('Unsupported computation input '+id)
    const layer=row.layer==='primitive'?'primitive':row.layer==='semantic'?'semantic':'component'
    yield [row.path,makeAuthoredToken({id:row.canonicalId,semanticType:row.semanticType,layer},row.resolved)]
   }
  }
 }
}

export function resolveAuthored(document:Document,context:AuthoringContext={}):ReturnType<typeof model.resolveAuthored>{
 return model.resolveAuthored(document,sourceContext(context))
}
export function authoredSession(context:AuthoringContext={}):ReturnType<typeof model.authoredSession>{
 return model.authoredSession(sourceContext(context))
}

// Existing Meta bindings are supplied as read-only sources for the current appearance.
export function authoredContext(config:Config,mode:string,registry?:Registry):AuthoringContext{
 const resources=config.assets??{}
 const sources:Document={}
 if('starter' in config&&config.starter==='blank')return {mode}
 const appearance=config.axes?.appearance[mode]
 if(appearance){
  const colors=generateColors(config.colors,mode)
  const values=new Map([...colors,...generateColorRoles(config.colors,colors,appearance.colorMode)].map(row=>[row.name,row.hex]))
  for(const role of metaColors(config)){
   if(!boundMeta(role))continue
   const effective=metaAppearances(config,role).find(row=>row.id===mode)
   const hex=effective&&values.get(effective.source)
   if(!hex||!effective)continue
   const {r,g,b,a}=finiteHexColor(hex)
   const id=metaColorPath(role.name)
   put(sources,id.replaceAll('/','.'),makeAuthoredToken({id,layer:'semantic',semanticType:'color'},{
    colorSpace:'srgb',components:[r,g,b],alpha:a*Number(effective.opacity.split('/').at(-1))/100
   }))
  }
 }
 return {mode,sources,density:config.axes?.selection.density,registry:()=>registry??readRegistry({...config,authoredTokens:undefined,
   themeDefinition:config.themeDefinition?{...config.themeDefinition,calculations:undefined}:undefined}),
  resourceAvailable:(id,type)=>type==='assetReference'&&Object.hasOwn(resources,id)}
}

export function reviewAuthored(config:Config,document:Document,functions:readonly FunctionLibrary[]=[],registry?:Registry){
 assertCurrentCore(config)
 const modes=new Set([...Object.keys(config.axes?.appearance??{}),...authoringModes(document)])
 const diagnostics:string[]=[]
 const consumers=new Map<string,Set<string>>()
 const current=editableSubset(document,functions)
 if(current.unavailable.size){
  const old=config.authoredTokens??{}
  const previous=editableSubset(old,functions)
  const a=flatten(old),b=flatten(document)
  for(const [path,reason] of current.unavailable)if(previous.unavailable.get(path)!==reason||
    stableJson(a.get(path))!==stableJson(b.get(path))||stableJson(calculationPatterns(old))!==stableJson(calculationPatterns(document)))diagnostics.push(reason)
 }
 for(const mode of modes){
  try{
   const {dependencies}=resolveAuthored(current.document,{functions,...authoredContext(config,mode||config.axes?.selection.appearance||'',registry),mode})
   for(const [path,refs] of dependencies)for(const ref of refs){
    if(!consumers.has(ref))consumers.set(ref,new Set())
    consumers.get(ref)!.add(path)
   }
  }catch(error){diagnostics.push((mode||'Default')+' · '+(error instanceof Error?error.message:String(error)))}
 }
 return {before:stableJson(config.authoredTokens??{}),after:stableJson(document),diagnostics,consumers,unavailable:current.unavailable}
}
export function applyAuthored(config:Config,review:ReturnType<typeof reviewAuthored>,functions:readonly FunctionLibrary[]=[]){
 assertCurrentCore(config)
 if(review.before!==stableJson(config.authoredTokens??{}))throw Error('Stale token review')
 if(review.diagnostics.length)throw Error(review.diagnostics.join('\n'))
 const next=JSON.parse(review.after)
 const current=reviewAuthored(config,next,functions)
 if(current.diagnostics.length)throw Error(current.diagnostics.join('\n'))
 config.authoredTokens=next
}
