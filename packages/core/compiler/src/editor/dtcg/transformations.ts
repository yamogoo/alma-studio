import {fieldType,tokenTypes,type TokenTypeId as Kind} from '@alma-tokens/core-tokens'
import {scopeDeclarations,validateCssGraph,declarationBlock,references} from '@alma-tokens/core-tokens/css-scopes'
import {functionRegistry,type FunctionStep} from '../functions'
import {resolveAuthored,referenceAt,tokenInfo,type AuthoringContext} from './authored'
import {authoredCssValue,exportAuthored} from './authoredExport'
import {traceDependencies} from './tokenClosure'
import {EXTENSION,isObject,type Document} from './types'

export interface WebTransformations {
 mode:'static'|'dynamic'|'hybrid'
 runtimeTokens:string[]
 name?:'preserve'|'kebab'|'camel'|'snake'
 prefix?:string
 dimension?:'preserve'|'px'|'rem'
 rootSize?:number
 keepPx?:Kind[]
 duration?:'preserve'|'ms'|'s'
 color?:'preserve'|'hex'|'rgb'
 references?:'preserve'|'strict'|'resolve'
}
export function webProfile(doc:Document):WebTransformations|undefined{
 const ext=doc.$extensions
 const data=isObject(ext)?ext[EXTENSION]:undefined
 return isObject(data)?data.web as WebTransformations|undefined:undefined
}
export function withWebProfile(doc:Document,web:WebTransformations={mode:'hybrid',runtimeTokens:[]}):Document{
 const ext=isObject(doc.$extensions)?doc.$extensions:{}
 const data=ext[EXTENSION]
 return {...doc,$extensions:{...ext,[EXTENSION]:{...isObject(data)?data:{},web:structuredClone(web)}}}
}
function nameFor(path:string,p:WebTransformations){
 const words=path.replace(/([a-z0-9])([A-Z])/g,'$1-$2').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
 const name=p.name==='camel'?words.map((w,i)=>i?w[0].toUpperCase()+w.slice(1):w).join(''):
  p.name==='snake'||p.name==='kebab'?words.join(p.name==='snake'?'_':'-'):path.replace(/[^a-zA-Z0-9_-]/g,'-')
 if(!name||p.prefix&&!/^[a-zA-Z_][\w-]*$/.test(p.prefix))throw Error(path+' · Invalid CSS name or prefix')
 return '--'+(p.prefix?p.prefix+'-':'')+name
}
function convert(value:unknown,kind:Kind,p:WebTransformations):unknown{
 if(Array.isArray(value))return value.map(v=>convert(v,kind,p))
 if(!isObject(value))return value
 if(typeof value.value==='number'){
  if(value.unit==='s'||value.unit==='ms'){
   if(p.duration&&p.duration!=='preserve'&&value.unit!==p.duration)
    return {unit:p.duration,value:p.duration==='ms'?value.value*1000:value.value/1000}
  }else if(value.unit==='px'||value.unit==='rem'){
   const unit=p.keepPx?.includes(kind)?'px':p.dimension
   if(unit&&unit!=='preserve'&&value.unit!==unit){
    const n=unit==='px'?value.value*p.rootSize!:value.value/p.rootSize!
    if(!Number.isFinite(n))throw Error('Expected a positive finite root size')
    return {unit,value:n}
   }
  }
 }
 return Object.fromEntries(Object.entries(value).map(([key,v])=>{
  const child=fieldType(kind,key)
  return [key,child?convert(v,child,p):v]
 }))
}
function serialize(kind:Kind,value:unknown,p:WebTransformations,geometry?:Parameters<typeof authoredCssValue>[2]){
 const v=convert(value,kind,p)
 return authoredCssValue(kind,v,geometry,p.color)
}
type Output={path:string;id:string;name:string;kind:Kind;baseline:unknown;css:string;live:boolean;input:boolean}
export function compileAuthoredWeb(doc:Document,p:WebTransformations=webProfile(doc)??{mode:'hybrid',runtimeTokens:[]},
 context:AuthoringContext={},selected?:readonly string[]){
 if(!['static','dynamic','hybrid'].includes(p.mode)||!Array.isArray(p.runtimeTokens)||p.mode==='static'&&p.runtimeTokens.length)
  throw Error('Invalid formula mode or static profile with live inputs')
 if(p.rootSize!==undefined&&(!Number.isFinite(p.rootSize)||p.rootSize<=0))throw Error('Expected positive root size')
 for(const [key,allowed] of Object.entries({dimension:['preserve','px','rem'],duration:['preserve','s','ms'],name:['preserve','camel','snake','kebab'],color:['preserve','hex','rgb'],references:['strict','resolve','preserve']})){
  const v=p[key as keyof WebTransformations]
  if(v!==undefined&&!allowed.includes(String(v)))throw Error('Invalid '+key)
 }
 const {resolved,rows,dependencies,calculations,graph}=resolveAuthored(doc,context)
 const info=(key:string)=>tokenInfo(key,resolved.get(key)!)
 const ids=new Map([...resolved.keys()].map(key=>[info(key).id,key]))
 const roots=selected??[...rows.keys()]
 const paths=traceDependencies(new Set(roots),key=>dependencies.get(key)??[])
 const inputs=new Set<string>()
 const warnings:string[]=[]
 const names=new Map<string,string>(),used=new Set<string>()
 for(const key of p.runtimeTokens){
  const path=ids.get(key)??key
  if(!paths.has(path)||!resolved.has(path)||path!==key&&resolved.has(key))throw Error('Unknown, ambiguous or pruned live input '+key)
  if(calculations.has(path)||dependencies.get(path)?.size||!['dimension','number','duration','color'].includes(tokenTypes[info(path).semanticType].valueType))
   throw Error(path+' · Expected a writable primitive input')
  inputs.add(path)
 }
 for(const path of paths){
  if(!resolved.has(path))throw Error('Missing output '+path)
  const name=nameFor(path,p)
  if(used.has(name))throw Error(path+' · CSS name collision '+name)
  names.set(path,name)
  used.add(name)
  if(p.mode==='dynamic'&&!dependencies.get(path)?.size&&!calculations.has(path)&&['dimension','duration','number','color'].includes(tokenTypes[info(path).semanticType].valueType))
   inputs.add(path)
 }
 const ops=functionRegistry(context.functions)
 const outputs=new Map<string,Output>()
 const declarations=new Map<string,string>()
 function emit(path:string):Output{
  const cached=outputs.get(path)
  if(cached)return cached
  const {id,semanticType:kind,geometry}=info(path)
  const baseline=resolved.get(path)!.$value
  const raw=graph.get(path)!.$value
  const alias=referenceAt(raw)
  const name=names.get(path)!
  const tree=calculations.get(path)
  const deps=[...dependencies.get(path)??[]].map(emit)
  const live=inputs.has(path)||deps.some(d=>d.live)||!!tree&&p.mode==='dynamic'
  function reject(why:string):never{
   throw Error((context.mode??'default')+' · '+path+' ← '+deps.filter(d=>d.live).map(d=>d.path).join(', ')+' · '+why+' · Use an explicit static snapshot and rebuild after changes')
  }
  function lower(step:FunctionStep):{text:string;live:boolean}{
   const literal=()=>serialize(step.kind,step.value,p)
   if(step.source){
    const source=emit(step.source)
    if(!source.live&&p.mode!=='dynamic')return {text:literal(),live:false}
    if(step.parts?.length)reject(step.at+' · CSS cannot extract a property')
    if(serialize(step.kind,source.baseline,p)!==serialize(source.kind,source.baseline,p))reject(step.at+' · Incompatible unit policy')
    return {text:'var('+source.name+')',live:true}
   }
   if(!step.op)return {text:literal(),live:false}
   const args=step.args!.map(lower)
   if(p.mode!=='dynamic'&&!args.some(a=>a.live))return {text:literal(),live:false}
   const operator=ops.find(fn=>fn.id===step.op)?.css
   const [x,y,z]=args.map(a=>a.text)
   if(!operator||operator==='round')return reject(step.at+' · '+step.op+' lacks equivalent live syntax in this profile')
   if(operator==='/'&&args[1].live)return reject(step.args![1].at+' · Possible zero divisor')
   if(operator==='clamp'&&(args[1].live||args[2].live))return reject(step.at+' · Bounds may reverse')
   const text=operator==='clamp'?'clamp('+y+', '+x+', '+z+')':operator==='min'||operator==='max'?operator+'('+x+', '+y+')':
    'calc('+x+' '+operator+' '+y+')'
   return {text,live:true}
  }
  let css=serialize(kind,baseline,p,geometry)
  if(tree){
   if(live)css=lower(tree).text
   else{
    if(p.references==='strict'&&deps.length)reject('Strict preservation requires live computation')
    warnings.push(path+' · Folded computation. Rebuild when static sources change')
   }
  }else if(alias&&!alias.parts.length&&(live||p.references!=='resolve')){
   const target=emit(alias.path)
   if(css===serialize(target.kind,target.baseline,p,info(alias.path).geometry))css='var('+target.name+')'
   else if(live||p.references==='strict')reject('Incompatible alias transformation')
   else warnings.push(path+' · Alias resolved after transformation')
  }else if(deps.length){
   if(live||p.references==='strict')reject('Cannot preserve CSS field references')
   warnings.push(path+' · Resolved field reference')
  }
  const output={id,path,name,kind,baseline,css,live,input:inputs.has(path)}
  outputs.set(path,output)
  declarations.set(name,css)
  if(kind==='typography'&&isObject(baseline)){
   const extra=name+'-letter-spacing'
   if(used.has(extra))reject('CSS name collision '+extra)
   declarations.set(extra,serialize('letterSpacing',baseline.letterSpacing,p))
  }
  if(kind==='strokeStyle'&&isObject(baseline)||kind==='border'&&isObject(baseline)&&isObject(baseline.style))
   warnings.push(path+' · CSS shorthand approximates custom dashes as dashed')
  return output
 }
 for(const path of [...paths].sort())emit(path)
 validateCssGraph(declarations)
 const boundary=scopeDeclarations(declarations,new Map(),[...inputs].map(path=>names.get(path)!))
 validateCssGraph(new Map([...declarations,...boundary]))
 const text=declarationBlock(':root',declarations)+'\n'+(boundary.size?declarationBlock('[data-alma-scope]',boundary)+'\n':'')
 const manifest=[...outputs.values()].map(row=>({...row,mode:p.mode,references:references(row.css)}))
 for(const row of outputs.values())if(row.kind==='typography'){
  const name=row.name+'-letter-spacing'
  manifest.push({...row,mode:p.mode,name,css:declarations.get(name)!,references:[]})
 }
 return {text,manifest,warnings,declarations,boundary,mode:p.mode}
}

export interface FunctionCapability {
 target:'CSS'|'DTCG'|'SCSS'|'Style Dictionary'
 stage:'runtime'|'build'
 method:'native'|'expression'|'resolved'|'unsupported'
 evidence:'verified'|'fixture-only'
 retained:string[]
 fragment:string
 reason?:string
}
/** Preview uses actual target compilation. Fixture consumers never become export commands. */
export function calculationDelivery(doc:Document,path:string,context:AuthoringContext={}){
 const results:FunctionCapability[]=[]
 function target(target:FunctionCapability['target'],plan:()=>Omit<FunctionCapability,'target'|'evidence'>){
  const evidence=target==='CSS'||target==='DTCG'?'verified':'fixture-only'
  try{results.push({target,evidence,...plan()})}
  catch(error){results.push({target,evidence,stage:'build',method:'unsupported',retained:[],fragment:'',reason:String(error)})}
 }
 let css:ReturnType<typeof compileAuthoredWeb>|undefined
 for(const name of ['CSS','SCSS'] as const)target(name,()=>{
  css??=compileAuthoredWeb(doc,webProfile(doc),context)
  const item=css.manifest.find(row=>row.path===path)
  if(!item)throw Error('Missing output '+path)
  const method=item.css.startsWith('var(')?'native':item.live?'expression':'resolved'
  return {method,stage:item.live?'runtime':'build',retained:item.references,fragment:item.name+': '+item.css+';',
   reason:[name==='SCSS'?'CSS passthrough':'',...css.warnings.filter(w=>w.startsWith(path+' · '))].filter(Boolean).join(' · ')}
 })
 for(const name of ['DTCG','Style Dictionary'] as const)target(name,()=>{
  const output=JSON.parse(exportAuthored(doc,'strict',context).text)
  const row=path.split('.').reduce((data,key)=>data[key],output)
  if(!row)throw Error('No portable representation for '+path)
  const alias=referenceAt(row.$value)
  return {method:alias?'native':'resolved',stage:'build',retained:alias?[alias.path]:[],fragment:JSON.stringify(row),
   reason:alias?undefined:'Typed baseline. Rebuild on input changes'}
 })
 return results
}
