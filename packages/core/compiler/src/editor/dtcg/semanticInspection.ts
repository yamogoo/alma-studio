import {publicCssName} from '@alma-tokens/core-tokens/public-naming'
import {isObject,LAYERS,type Layer,type Registry,type SourceToken} from './types'
import type {PreparedPackage} from './package'
import {recipeRelations} from '../recipeRelations'
import {recipeFlags} from '../recipeStyles'
import {ownedType} from './typeOwnership'

/** One token per projection of a channel. Keep the technical ID for
 * registry lookups and use the owning UUID across public migrations. */
export function semanticId(registry:Registry,id:string){
 const channel=registry.channels?.[id]
 if(!channel)return id
 const state=id.split('/').at(-1)
 return JSON.stringify(['channel',channel.id,channel.coordinate??(state===channel.key?null:state)])
}

export function identityOf(model:PreparedPackage,t:SourceToken){
 const {id,owner,layer,sourcePath}=t.metadata
 const path=model.names.byId.get(id)!
 const channel=model.registry.channels?.[id]
 const lifecycle=channel&&model.registry.channelLifecycle?.[channel.id]
 return {id,canonicalId:semanticId(model.registry,id),owner:channel?.roleId??owner,layer,sourcePath,
  path,css:publicCssName(path),semanticType:t.semanticType??ownedType(t.metadata,t.type),
  ...channel&&{channelId:channel.id},...lifecycle&&{lifecycle}}
}

export function selectedContext(model:PreparedPackage,context:Record<string,string>){
 const axes=model.registry.axes
 for(const [key,value] of Object.entries(context)){
  if(!Object.hasOwn(axes,key)||!axes[key].contexts.includes(value))throw Error('Unsupported context · '+key)
 }
 return Object.fromEntries(Object.entries(axes).map(([k,a])=>[k,context[k]??a.default]))
}

export interface TokenSelector {
 kind:'tokens'|'relations'|'platform'
 view?:'authored'|'resolved'
 layer?:Layer
 family?:string
 owner?:string
 type?:string
 lifecycle?:'active'|'deprecated'
 component?:string
 part?:string
 property?:string
 origin?:string
 source?:string
 selection?:Record<string,string>
 active?:string[]
 provenance?:boolean
 offset?:number
 limit?:number
}

const strings=['family','owner','type','component','part','property','origin','source']
export const filterSchema={type:'object',additionalProperties:false,required:['kind'],properties:{
 kind:{enum:['tokens','relations','platform']},view:{enum:['authored','resolved']},layer:{enum:LAYERS},
 lifecycle:{enum:['active','deprecated']},provenance:{type:'boolean'},
 offset:{type:'integer',minimum:0},limit:{type:'integer',minimum:1,maximum:100},
 selection:{type:'object',additionalProperties:{type:'string'}},active:{type:'array',items:{type:'string'}},
 ...Object.fromEntries(strings.map(k=>[k,{type:'string',minLength:1}]))
}}

export function selector(raw:unknown):TokenSelector{
 if(!isObject(raw))throw Error('Expected a typed selector')
 const allowed=['kind','limit','offset','view','provenance']
 const fail=()=>{throw Error('Invalid read-only selector')}
 if(raw.kind==='tokens')allowed.push('layer','family','owner','lifecycle','type','source')
 else if(raw.kind==='relations')allowed.push('component','part','property','origin','selection','active','source','type')
 else if(raw.kind!=='platform')fail()
 const text=(x:unknown)=>typeof x==='string'&&x.length>0&&x.length<=1024
 for(const [k,v] of Object.entries(raw)){
  if(!allowed.includes(k)||strings.includes(k)&&!text(v))fail()
  if(k==='limit'||k==='offset'){
    if(typeof v!=='number'||!Number.isSafeInteger(v)||v<0||k==='limit'&&(v<1||v>100))fail()
  }else if(k==='provenance'&&typeof v!=='boolean'||k==='layer'&&!LAYERS.includes(v as Layer)||
    k==='view'&&v!=='authored'&&v!=='resolved'||k==='lifecycle'&&v!=='active'&&v!=='deprecated')fail()
  if(k==='selection'||k==='active'){
   if(!raw.component||raw.view!=='resolved')fail()
   if(k==='selection'? !isObject(v)||!Object.values(v).every(text):!Array.isArray(v)||!v.every(text))fail()
  }
 }
 return raw as unknown as TokenSelector
}

export function inspectRelations(model:PreparedPackage,q:TokenSelector,context:Record<string,string>){
 const doc=model.componentRecipes
 if(!doc)return []
 const rows=doc.recipes.flatMap(recipe=>{
  if(q.component&&q.component!==recipe.id)return []
  const {styles}=recipe
  const selection={...q.selection}
  for(const [k,v] of Object.entries(selection)){
   const choices=k==='state'?styles.states:k==='size'?styles.size:Object.hasOwn(styles.variants,k)&&styles.variants[k]
   if(!choices||!Object.hasOwn(choices,v))throw Error('Unavailable facet · '+k+'.'+v)
  }
  if(q.active?.some(k=>!recipeFlags(styles).includes(k)))throw Error('Unavailable state')
  if(styles.variants.density&&context.density){
   if(selection.density&&selection.density!==context.density)throw Error('Conflicting density')
   selection.density=context.density
  }
  const effective=q.view==='resolved'?{appearance:context.appearance,selection,active:q.active}:undefined
  return recipeRelations(recipe,doc.recipeOverrides,recipe.slots,{effective})
 })
 return rows.filter(r=>(!q.part||r.target.part===q.part)&&(!q.property||r.target.property===q.property)&&
  (!q.origin||r.origin===q.origin)&&(!q.type||r.type===q.type)&&(!q.source||r.sources.includes(q.source)))
  .map(r=>({...r,sourceIds:r.sources.map(id=>semanticId(model.registry,id))}))
}

export function page<T extends {id:string}>(rows:T[],q:TokenSelector){
 const offset=q.offset??0
 rows.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)
 return {total:rows.length,offset,rows:rows.slice(offset,offset+(q.limit??50))}
}
