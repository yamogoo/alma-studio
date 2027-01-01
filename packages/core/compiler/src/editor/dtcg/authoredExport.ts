import {webProfile,compileAuthoredWeb} from './transformations'
import {dtcgMapping,tokenTypes,type TokenTypeId as Kind} from '@alma-tokens/core-tokens'
import {assertCurrentCore} from '@alma-tokens/tokens/recipe-facets'
import type {ThemeBuilderConfig as Config} from '../domain'
import {assertValid,validateDocument} from './validator'
import {flatten,lookup,put,stableJson} from './graph'
import {EXTENSION,isObject,type Document,type Token} from './types'
import {authoredContext,reviewAuthored,referenceAt,resolveAuthored,tokenInfo,type GradientGeometry,type AuthoringContext} from './authored'

type Length={value:number;unit:string}
type Color={colorSpace:string;components:(number|string)[];alpha?:number}
type Stop={color:Color;position:number}
const cssWeights:Record<string,number>={
 thin:100,hairline:100,'extra-light':200,'ultra-light':200,light:300,normal:400,regular:400,book:400,medium:500,
 'semi-bold':600,'demi-bold':600,bold:700,'extra-bold':800,'ultra-bold':800,black:900,heavy:900,'extra-black':950,'ultra-black':950
}
const length=(value:Length)=>String(value.value)+value.unit
const families=(value:string|string[])=>(Array.isArray(value)?value:[value]).map(f=>JSON.stringify(f)).join(', ')
type PaintFormat='preserve'|'rgb'|'hex'
function paint(c:Color,format?:PaintFormat){
 if(format==='rgb'||format==='hex'){
  if(c.colorSpace!=='srgb'||c.components.some(x=>typeof x!=='number'||x<0||x>1))throw Error('Cannot convert color without gamut loss')
  const alpha=c.alpha??1
  const rgb=c.components.map(n=>Number(n)*255)
  if(format==='rgb')return 'rgb('+rgb.join(' ')+' / '+alpha+')'
  if(alpha!==1&&Math.abs(alpha*255-Math.round(alpha*255))>1e-9)throw Error('Cannot represent alpha exactly in HEX. Use RGB')
  return '#'+[...rgb,...alpha===1?[]:[alpha*255]].map(n=>Math.round(n).toString(16).padStart(2,'0')).join('')
 }
 const values=c.components.map((value,i)=>['hsl','hwb'].includes(c.colorSpace)&&i>0&&value!=='none'?value+'%':value).join(' ')
 const fn=['hsl','hwb','lch','lab','oklch','oklab'].includes(c.colorSpace)
 return (fn?c.colorSpace+'(':'color('+c.colorSpace+' ')+values+' / '+(c.alpha??1)+')'
}
export function gradientCss(stops:Stop[],g:GradientGeometry={kind:'linear'},format?:PaintFormat){
 if(!stops.length)return 'none'
 if(stops.length===1)return paint(stops[0].color,format)
 const center=(g.center??[.5,.5]).map(n=>n*100+'%').join(' ')
 const angle=(g.angle??(g.kind==='linear'?180:0))+'deg'
 const size=g.radii?'ellipse '+g.radii.map(n=>n*100+'%').join(' '):'ellipse'
 const direction=g.kind==='linear'?angle:g.kind==='conic'?'from '+angle+' at '+center:size+' at '+center
 const space=g.interpolation?' in '+g.interpolation:''
 return (g.repeat?'repeating-':'')+g.kind+'-gradient('+direction+space+', '+stops.map(s=>paint(s.color,format)+' '+(s.position*100)+'%').join(', ')+')'
}
export function strokePattern(dashes:Length[]){
 return dashes.length%2?[...dashes,...dashes]:[...dashes]
}
export function authoredCssValue(type:Kind,value:unknown,geometry?:GradientGeometry,format?:PaintFormat):string{
 if(type==='lineHeight'&&typeof value==='number')return String(value)
 const kind=type==='lineHeight'?'dimension':tokenTypes[type].valueType
 switch(kind){
  case 'dimension':case 'duration':return length(value as Length)
  case 'color':return paint(value as Color,format)
  case 'gradient':return gradientCss(value as Stop[],geometry,format)
  case 'shadow':return (Array.isArray(value)?value:[value]).map(row=>
    [row.inset?'inset':'',length(row.offsetX),length(row.offsetY),length(row.blur),length(row.spread),paint(row.color,format)].filter(Boolean).join(' ')).join(', ')
  case 'fontWeight':return String(typeof value==='string'?cssWeights[value]:value)
  case 'fontFamily':return families(value as string|string[])
  case 'cubicBezier':return 'cubic-bezier('+(value as number[]).join(', ')+')'
  case 'text':return type==='text'?JSON.stringify(value):String(value)
  case 'strokeStyle':return typeof value==='string'?value:'dashed'
  case 'border':case 'typography':case 'transition':{
   if(!isObject(value))throw Error('Expected '+kind)
   const part=(type:Kind,field:string)=>authoredCssValue(type,value[field],undefined,format)
   if(kind==='border')return [part('borderWidth','width'),part('strokeStyle','style'),part('color','color')].join(' ')
   if(kind==='transition')return [part('duration','duration'),part('cubicBezier','timingFunction'),part('duration','delay')].join(' ')
   return part('fontWeight','fontWeight')+' '+part('fontSize','fontSize')+'/'+value.lineHeight+' '+part('fontFamily','fontFamily')
  }
  case 'resource':return JSON.stringify(value)
  default:return String(value)
 }
}
export function readAuthoredDocument(doc:Document,choice?:'source'|'portable'){
 const data=doc.$extensions
 const library=isObject(data)?data[EXTENSION]:undefined
 if(!isObject(library)||!Object.hasOwn(library,'authored'))return structuredClone(doc)
 if(library.version!==1||!isObject(library.authored))throw Error('Unsupported Alma token document')
 if(isObject(library.baseline)){
  const { $extensions:_,...portable }=doc
  if(stableJson(portable)!==stableJson(library.baseline)){
   if(!choice)throw Error('Stale computed fallback. Choose source or portable values')
   if(choice==='portable'){
    const plain=structuredClone(portable)
    for(const token of flatten(plain).values()){
     if(token.$extensions)delete token.$extensions[EXTENSION]
    }
    return plain
   }
  }
 }
 return structuredClone(library.authored)
}
export type AuthoringFormat='alma'|'strict'|'css'|'ts'
export function exportAuthored(document:Document,format:AuthoringFormat,context:AuthoringContext={}){
 const profile=webProfile(document)
 if(format==='css'&&profile)return compileAuthoredWeb(document,profile,context)
 const {rows,graph,resolved,dependencies,calculations}=resolveAuthored(document,context)
 const warnings:string[]=[],css:string[]=[]
 const output:Document={},values:Record<string,unknown>=Object.create(null)
 const names=new Set<string>()
 const paths=new Set(rows.keys())
 for(const refs of dependencies.values())for(const path of refs)paths.add(path)
 for(const path of [...paths].sort()){
  const token=resolved.get(path)!,raw=graph.get(path)!
  const info=tokenInfo(path,token),kind=info.semanticType
  const type=dtcgMapping(kind,token.$value)
  values[path]=token.$value
  if(format==='css'){
   const name='--'+path.replace(/[^a-zA-Z0-9_-]/g,'-')
   if(names.has(name))throw Error(path+' · CSS name collision')
   names.add(name)
   const style=kind==='border'&&isObject(token.$value)?token.$value.style:kind==='strokeStyle'?token.$value:undefined
   if(isObject(style))warnings.push(path+' · CSS approximates custom dashes as dashed')
   css.push('  '+name+': '+authoredCssValue(kind,token.$value,info.geometry)+';')
   if(kind==='typography'&&isObject(token.$value)){
    if(names.has(name+'-letter-spacing'))throw Error(path+' · CSS name collision')
    names.add(name+'-letter-spacing')
    css.push('  '+name+'-letter-spacing: '+length(token.$value.letterSpacing as Length)+';')
   }
   continue
  }
  if(format==='ts')continue
  if(kind==='gradient'&&Array.isArray(token.$value)&&!token.$value.length){
   const reason=path+'.$value · The pinned DTCG schema requires at least one gradient stop'
   if(format==='strict')throw Error(reason)
   warnings.push(reason+'. Saved in the Alma extension only')
   continue
  }
  if(!type){
   const uses=[...dependencies].filter(([,refs])=>refs.has(path))
   if(format==='strict'&&kind==='boolean'&&uses.length&&uses.every(([consumer])=>tokenInfo(consumer,resolved.get(consumer)!).semanticType==='shadow')){
    warnings.push(path+' · No native boolean. Materialized as shadow inset only')
    continue
   }
   if(format==='strict')throw Error(path+' · No native DTCG 2025.10 representation for '+kind)
   continue
  }
  if(format==='strict'&&(info.modes||info.stopOpacities))
   warnings.push(path+' · Strict DTCG projects the selected mode and omits Alma authoring metadata')
  if(format==='strict'&&(info.geometry||info.typography))warnings.push(path+' · Strict DTCG omits Alma geometry or additional typography fields')
  let value=calculations.has(path)?token.$value:raw.$value
  if(calculations.has(path))warnings.push(path+' · Computation resolved for this context. Rebuild after input changes')
  if(kind==='shadow'){
   const layer=(v:unknown,r:unknown)=>isObject(v)&&isObject(r)&&referenceAt(v.inset)?{...v,inset:r.inset}:v
   const result=token.$value
   value=Array.isArray(value)&&Array.isArray(result)?value.map((v,i)=>layer(v,result[i])):layer(value,result)
  }
  if(kind==='gradient'&&Array.isArray(value)&&Array.isArray(token.$value)){
   const result=token.$value
   value=value.map((v,i)=>{
    if(info.stopOpacities?.[i]!=null)return result[i]
    if(!isObject(v)||referenceAt(v))return v
    const n=referenceAt(v.position)
    const source=n?lookup(resolved.get(n.path)?.$value,n.parts,path):v.position
    return typeof source==='number'&&(source<0||source>1)?{...v,position:result[i].position}:v
   })
  }
  const native:Token={$type:type,$value:value}
  if(raw.$description!==undefined)native.$description=raw.$description
  if(format==='alma')native.$extensions={...raw.$extensions,[EXTENSION]:info}
  put(output,path,native)
 }
 if(format==='alma')output.$extensions={[EXTENSION]:{version:1,authored:document,...calculations.size&&{baseline:{...output}}}}
 if(format==='strict'){
  // Keep opaque third-party extensions at their original group or token.
  // Only the reserved authoring data is private to the editable projection.
  function annotate(source:Document,target:Document){
   for(const key of ['$description','$deprecated'])if(source[key]!==undefined)target[key]=source[key]
   if(isObject(source.$extensions)){
    const {[EXTENSION]:_,...external}=source.$extensions
    if(Object.keys(external).length)target.$extensions=structuredClone(external)
   }
   if('$value' in source||'$ref' in source)return
   for(const [key,item] of Object.entries(source)){
    if(key.startsWith('$')&&key!=='$root'||!isObject(item))continue
    if(isObject(target[key]))annotate(item,target[key])
   }
  }
  annotate(document,output)
 }
 if(format==='strict'||format==='alma')assertValid(validateDocument(output))
 const text=format==='css'?':root {\n'+css.join('\n')+'\n}\n':format==='ts'?'export const tokens = '+stableJson(values).trimEnd()+' as const\n':stableJson(output)
 return {text,warnings}
}
export function projectTokenExport(config:Config,format:AuthoringFormat,mode=config.axes?.selection.appearance??''){
 assertCurrentCore(config)
 const {diagnostics}=reviewAuthored(config,config.authoredTokens??{})
 if(diagnostics.length)throw Error(diagnostics.join('\n'))
 return exportAuthored(config.authoredTokens??{},format,authoredContext(config,mode))
}
