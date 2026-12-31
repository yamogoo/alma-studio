import {compatibleReference,dtcgMapping,fieldType,tokenTypes,validTokenValue,type TokenTypeId as Kind,type TypeContext} from '@alma-tokens/core-tokens'
import {assertCurrentCore} from '@alma-tokens/tokens/recipe-facets'
import {assertFiniteData,finiteHexColor} from '../../colorMaterialization'
import {generateColors,generateColorRoles,type ThemeBuilderConfig as Config} from '../domain'
import {metaColors,metaAppearances,metaColorPath,boundMeta} from '../metaColors'
import {flatten,lookup,pointerParts,put,resolveGraph,stableJson} from './graph'
import {traceDependencies} from './tokenClosure'
import {expandGroups} from './validator'
import {EXTENSION,isObject,type Document,type Token} from './types'

export type TokenLevel='primitive'|'semantic'|'component'
export interface GradientGeometry {
 kind:'linear'|'radial'|'conic'
 angle?:number
 center?:[number,number]
 radii?:[number,number]
 repeat?:boolean
 interpolation?:string
}
export interface AuthoringInfo {
 id:string
 semanticType:Kind
 layer:TokenLevel
 modes?:Record<string,unknown>
 geometry?:GradientGeometry
 stopIds?:string[]
 stopOpacities?:unknown[]
 typography?:Record<string,unknown>
 negativeSpacing?:boolean
}
export type AuthoringContext=TypeContext & {mode?:string; sources?:Document}
export function tokenInfo(path:string,token:Token):AuthoringInfo{
 const data=token.$extensions?.[EXTENSION]
 const meta=isObject(data)?data:{}
 const kind=meta.semanticType??token.$type
 if(typeof kind!=='string'||!Object.hasOwn(tokenTypes,kind))throw Error(path+' · Unknown token type '+String(kind))
 const layer=meta.layer??'primitive'
 if(layer!=='primitive'&&layer!=='semantic'&&layer!=='component')throw Error(path+' · Invalid level')
 const id=meta.id??path
 if(typeof id!=='string'||!id.trim())throw Error(path+' · Invalid identity')
 if(meta.modes!==undefined&&!isObject(meta.modes))throw Error(path+' · Invalid mode values')
 return {...meta,id,semanticType:kind as Kind,layer}
}
export function makeAuthoredToken(info:AuthoringInfo,value:unknown,previous?:Token):Token{
 const representation=dtcgMapping(info.semanticType,value)??info.semanticType
 // Internal editing documents can also contain extension-only values.
 return {...previous,$type:representation,$value:value,$extensions:{...previous?.$extensions,[EXTENSION]:info}} as Token
}
export function referenceAt(value:unknown){
 if(typeof value==='string'&&/^\{[^{}]+\}$/.test(value))return {path:value.slice(1,-1),parts:[] as string[]}
 if(isObject(value)&&typeof value.$ref==='string'){
  const parts=pointerParts(value.$ref),at=parts.indexOf('$value')
  if(at<1)throw Error('Reference must select a token value')
  return {path:parts.slice(0,at).join('.'),parts:parts.slice(at+1)}
 }
}
export function fieldAddress(path:string,parts:string[]){
 return path+'.$value'+parts.map(k=>/^\d+$/.test(k)?'['+k+']':'.'+k).join('')
}
function purpose(kind:Kind,parts:string[]):Kind|undefined{
 if(!parts.length)return kind
 if(kind==='gradient'&&parts.at(-1)==='opacity')return 'opacity'
 const [key,...tail]=parts
 if(/^\d+$/.test(key)){
  if(kind==='cubicBezier')return 'number'
  if(kind==='fontFamily')return 'fontFamily'
  return tail.length?purpose(kind,tail):kind
 }
 const next=fieldType(kind,key)
 return next?purpose(next,tail.filter((part,i)=>!(i===0&&/^\d+$/.test(part)))):undefined
}
export function bindingIssue(target:AuthoringInfo,parts:string[],source:AuthoringInfo,sourceParts:string[],value:unknown,context:TypeContext={}){
 const order=['primitive','semantic','component']
 if(order.indexOf(source.layer)>order.indexOf(target.layer))return 'Cannot depend on a higher token level'
 const type=purpose(target.semanticType,parts),from=purpose(source.semanticType,sourceParts)
 if(!type)return 'This field requires a literal'
 if(!from||!compatibleReference({type,owner:target.id},{type:from,owner:source.id},context))
  return 'Expected '+type+', received '+(from??'untyped property')
 if(parts.length&&/^\d+$/.test(parts.at(-1)!)&&Array.isArray(value))return 'Expected one item. An array reference cannot fill one position'
 if(tokenTypes[type].valueType==='dimension'&&type!=='spacing'&&!validTokenValue(type,value,context))return 'Invalid '+type+' length'
 if(type==='gradient'&&!parts.length&&!Array.isArray(value))return 'Expected a whole gradient, received one stop'
 if(type==='lineHeight'&&parts.length&&typeof value!=='number')return 'Typography requires a unitless line height'
 if(type==='opacity'&&!validTokenValue(type,value))return 'Opacity must be in [0, 1]'
 if(type==='spacing'&&!validTokenValue(type,value,{...context,negativeSpacing:target.negativeSpacing===true}))return 'Spacing outside the permitted range'
}
function validateValue(kind:Kind,value:unknown,at:string,context:TypeContext){
 const invalid=(field=at,why='Invalid '+kind):never=>{throw Error(field+' · '+why)}
 const check=(type:Kind,v:unknown,key:string)=>validateValue(type,v,at+key,context)
 const props=tokenTypes[kind].properties
 if(kind==='gradient'||kind==='shadow'&&Array.isArray(value)){
  if(!Array.isArray(value)||!value.length&&kind==='shadow')return invalid()
  value.forEach((v,i)=>{
   if(Array.isArray(v))invalid(at+'['+i+']','Expected one item, received an array')
   validateFields(v,at+'['+i+']')
  })
  return
 }
 function validateFields(row:unknown,where:string){
  if(!isObject(row))return invalid(where,'Expected '+kind+' object')
  for(const key of Object.keys(row))if(!Object.hasOwn(props!,key))invalid(where+'.'+key,'Unexpected field')
  for(const [key,type] of Object.entries(props!)){
   if(!Object.hasOwn(row,key)){
    if(key==='inset'&&kind==='shadow')continue
    invalid(where+'.'+key,'Missing field')
   }
   if(kind==='typography'&&key==='lineHeight'&&typeof row[key]!=='number')invalid(where+'.lineHeight','Expected a unitless multiplier')
   validateValue(type as Kind,row[key],where+'.'+key,context)
  }
 }
 if(props)return validateFields(value,at)
 if(kind==='strokeStyle'&&isObject(value)){
  for(const key of Object.keys(value))if(!['dashArray','lineCap'].includes(key))invalid(at+'.'+key,'Unexpected field')
  if(!Array.isArray(value.dashArray))return invalid(at+'.dashArray')
  value.dashArray.forEach((v,i)=>check('dimension',v,'.dashArray['+i+']'))
  if(!validTokenValue(kind,value,context))invalid(at+'.lineCap')
 }
 if(kind==='cubicBezier'&&Array.isArray(value))value.forEach((n,i)=>{
  if(!Number.isFinite(n)||i%2===0&&(n<0||n>1))invalid(at+'['+i+']')
 })
 if(!validTokenValue(kind,value,context))invalid(at,kind==='assetReference'?'Missing Asset '+String(value):'Invalid '+kind)
}
export function authoringModes(doc:Document){
 const modes=new Set<string>([''])
 for(const row of flatten(doc).values()){
  const info=row.$extensions?.[EXTENSION]
  if(isObject(info)&&isObject(info.modes))for(const mode of Object.keys(info.modes))modes.add(mode)
 }
 return [...modes]
}
export function resolveAuthored(document:Document,context:AuthoringContext={}){
 assertFiniteData(document)
 function checkKeys(node:unknown,path:string){
  if(!isObject(node))throw Error(path+' · Expected a group or token')
  if('$value' in node||'$ref' in node){
   if(!path||'$value' in node&&'$ref' in node)throw Error(path+' · Expected one named token value')
   for(const key of Object.keys(node))if(!key.startsWith('$'))throw Error(path+'.'+key+' · Token/group collision')
   return
  }
  for(const [key,child] of Object.entries(node)){
   if(key.startsWith('$')&&key!=='$root')continue
   if(!key.trim()||/[.{}]/.test(key))throw Error(path+'.'+key+' · Invalid token name')
   checkKeys(child,path?path+'.'+key:key)
  }
 }
 checkKeys(document,'')
 const scoped:Document={}
 const rows=flatten(expandGroups(document))
 const identities=new Set<string>()
 for(const [path,token] of rows){
  const info=token.$extensions?.[EXTENSION]
  const modes=isObject(info)&&isObject(info.modes)?info.modes:{}
  const value=context.mode&&Object.hasOwn(modes,context.mode)?modes[context.mode]:token.$value
  if(isObject(info)&&info.semanticType==='lineHeight'&&referenceAt(value)&&!referenceAt(value)?.parts.length){
   // A line height can be a length or a multiplier. Inherit the actual wire type.
   Reflect.deleteProperty(token,'$type')
  }
  if(isObject(info)&&info.semanticType==='lineHeight'&&!referenceAt(value))token.$type=typeof value==='number'?'number':'dimension'
  if(isObject(info)&&Array.isArray(info.stopOpacities)&&Array.isArray(value)){
   const opacity=info.stopOpacities
   if(opacity.length!==value.length)throw Error(path+' · Stop opacity count changed')
   const stops=value.map((stop,i)=>opacity[i]==null?stop:{point:stop,opacity:opacity[i]})
   put(scoped,path,{...token,$value:stops})
  }else put(scoped,path,{...token,$value:value})
 }
 for(const [path,row] of flatten(context.sources??{}))put(scoped,path,row)
 const graph=flatten(scoped)
 const dependencies=new Map<string,Set<string>>()
 function inspect(path:string,raw:unknown,parts:string[],resolved:Map<string,Token>){
  const ref=referenceAt(raw)
  if(ref){
   const target=resolved.get(ref.path)
   const at=fieldAddress(path,parts)
   if(!target)throw Error(at+' · Missing '+ref.path)
   const current=tokenInfo(path,resolved.get(path)!)
   const field=current.semanticType==='gradient'&&parts[1]==='point'?[parts[0],...parts.slice(2)]:parts
   const issue=bindingIssue(current,field,tokenInfo(ref.path,target),ref.parts,lookup(target.$value,ref.parts,at),context)
   if(issue)throw Error(fieldAddress(path,field)+' → '+ref.path+' · '+issue)
   dependencies.get(path)!.add(ref.path)
  }else if(isObject(raw)||Array.isArray(raw)){
   for(const [key,value] of Object.entries(raw))inspect(path,value,[...parts,key],resolved)
  }
 }
 const resolved=resolveGraph(scoped,(path,token)=>{
  const info=tokenInfo(path,token)
  if(identities.has(info.id))throw Error(path+' · Duplicate identity '+info.id)
  identities.add(info.id)
  const kind=info.semanticType
  if(info.stopIds!==undefined&&(kind!=='gradient'||!Array.isArray(info.stopIds)||info.stopIds.some(id=>typeof id!=='string'||!id)||new Set(info.stopIds).size!==info.stopIds.length))
   throw Error(path+' · Invalid gradient stop IDs')
  if(info.stopOpacities!==undefined&&(kind!=='gradient'||!Array.isArray(info.stopOpacities)))
   throw Error(path+' · Invalid gradient opacity list')
  if(info.geometry!==undefined){
   const g=info.geometry
   if(kind!=='gradient'||!g||!['linear','radial','conic'].includes(g.kind)||
     g.angle!==undefined&&!Number.isFinite(g.angle)||
     g.interpolation!==undefined&&!['srgb','srgb-linear','lab','lch','oklab','oklch','hsl','hwb','xyz','xyz-d50','xyz-d65'].includes(g.interpolation)||
     g.repeat!==undefined&&typeof g.repeat!=='boolean'||
     [g.center,g.radii].some(pair=>pair!==undefined&&(!Array.isArray(pair)||pair.length!==2||!pair.every(Number.isFinite)))||
     g.radii?.some(n=>n<0))throw Error(path+' · Invalid gradient geometry')
  }
  if(kind==='gradient'&&Array.isArray(token.$value)){
   const stops=token.$value.map((raw,i)=>{
    const alpha=info.stopOpacities?.[i]!=null
    const stop=alpha&&isObject(raw)?raw.point:raw
    if(!isObject(stop)||!Number.isFinite(stop.position))return stop
    const position=Math.max(0,Math.min(1,Number(stop.position)))
    if(!alpha)return {...stop,position}
    if(!isObject(raw)||!validTokenValue('opacity',raw.opacity)||!validTokenValue('color',stop.color)||!isObject(stop.color))
     throw Error(fieldAddress(path,[String(i),'opacity'])+' · Invalid color or opacity')
    return {...stop,position,color:{...stop.color,alpha:Number(stop.color.alpha??1)*Number(raw.opacity)}}
   })
   return {...token,$value:stops}
  }
  return token
 })
 for(const [path,row] of graph){
  if(!rows.has(path))continue
  const token=resolved.get(path)!
  const info=tokenInfo(path,token)
  dependencies.set(path,new Set())
  inspect(path,row.$value,[],resolved)
  const expected=dtcgMapping(info.semanticType,token.$value)
  if(expected&&expected!==token.$type&&String(token.$type)!==info.semanticType)throw Error(path+' · Inconsistent type and representation')
  validateValue(info.semanticType,token.$value,path+'.$value',{...context,negativeSpacing:info.negativeSpacing===true})
 }
 return {rows,graph,resolved,dependencies}
}

// Existing Meta bindings are supplied as read-only sources for the current appearance.
export function authoredContext(config:Config,mode:string):AuthoringContext{
 const resources=config.assets??{}
 const sources:Document={}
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
 return {mode,sources,resourceAvailable:(id,type)=>type==='assetReference'&&Object.hasOwn(resources,id)}
}

export function reviewAuthored(config:Config,document:Document){
 assertCurrentCore(config)
 const modes=new Set([...Object.keys(config.axes?.appearance??{}),...authoringModes(document)])
 const diagnostics:string[]=[]
 const consumers=new Map<string,Set<string>>()
 for(const mode of modes){
  try{
   const {dependencies}=resolveAuthored(document,{...authoredContext(config,mode||config.axes?.selection.appearance||''),mode})
   for(const [path,refs] of dependencies)for(const ref of refs){
    if(!consumers.has(ref))consumers.set(ref,new Set())
    consumers.get(ref)!.add(path)
   }
  }catch(error){diagnostics.push((mode||'Default')+' · '+(error instanceof Error?error.message:String(error)))}
 }
 return {before:stableJson(config.authoredTokens??{}),after:stableJson(document),diagnostics,consumers}
}
export function applyAuthored(config:Config,review:ReturnType<typeof reviewAuthored>){
 assertCurrentCore(config)
 if(review.before!==stableJson(config.authoredTokens??{}))throw Error('Stale token review')
 if(review.diagnostics.length)throw Error(review.diagnostics.join('\n'))
 const next=JSON.parse(review.after)
 const current=reviewAuthored(config,next)
 if(current.diagnostics.length)throw Error(current.diagnostics.join('\n'))
 config.authoredTokens=next
}

export function editAuthored(document:Document,path:string,info:AuthoringInfo,value:unknown){
 const keys=path.split('.')
 if(keys.some(key=>!key||key.trim()!==key||/[{}]/.test(key)||key.startsWith('$')&&key!=='$root'))throw Error('Choose a valid dot-separated key')
 const next=structuredClone(document)
 const previous=flatten(next).get(path)
 if(previous){
  const metadata=previous.$extensions?.[EXTENSION]
  const id=isObject(metadata)?metadata.id??path:path
  if(id!==info.id)throw Error(path+' · Key already exists')
  const group=lookup(next,keys.slice(0,-1),path) as Document
  delete group[keys.at(-1)!]
 }
 const row=makeAuthoredToken(info,value,previous)
 Reflect.deleteProperty(row,'$ref')
 put(next,path,row)
 return next
}
export function authoredConsumers(document:Document,target:string){
 const reverse=new Map<string,Set<string>>()
 function visit(value:unknown,at:string){
  const ref=referenceAt(value)
  if(ref){
   if(!reverse.has(ref.path))reverse.set(ref.path,new Set())
   reverse.get(ref.path)!.add(at)
  }else if(isObject(value)||Array.isArray(value))for(const child of Object.values(value))visit(child,at)
 }
 for(const [path,row] of flatten(document)){
  visit(row.$value,path)
  const info=row.$extensions?.[EXTENSION]
  if(isObject(info)){visit(info.modes,path);visit(info.stopOpacities,path)}
 }
 return [...traceDependencies(new Set([target]),path=>reverse.get(path)??[])].filter(path=>path!==target)
}
export {flatten as authoredRows} from './graph'
export type {Document as AuthoredDocument,Token as AuthoredToken} from './types'
