import type {TypographyRow} from './domain'
import {tokenKind,propertyKind} from '@alma-tokens/tokens/recipe-token-kinds'
import type {StyleValue} from '@alma-tokens/tokens/recipe-styles'

export function metricSource(path:string,rows:readonly TypographyRow[],geometry:(path:string)=>number){
 if(!path.endsWith('/line-height')&&!path.endsWith('/font-size'))return geometry(path)
 const row=rows.find(t=>t.id===path.split('/')[0])
 if(!row)throw Error('Missing absolute typography metric '+path)
 return path.endsWith('/line-height')?row.lineHeight:row.fontSize
}

const symbols={add:'+',subtract:'−',multiply:'×',divide:'÷',min:'min',max:'max'}
const dimensions=new Set(['sizing','spacing','radius','strokeWidth'])
export const isDerived=(value:StyleValue):value is Extract<StyleValue,{op:string}>=>!!value&&typeof value==='object'&&'op' in value
export const lengthProperty=(key:string)=>dimensions.has(propertyKind(key)??'')

/** Numeric projection of the existing recipe AST. Leaves are registered px
 * dimensions or scalar factors. DOM bounds and CSS relative units stay outside. */
export function recipeLength(root:StyleValue,resolve?:(id:string)=>number,property?:string,
 local=(id:string)=>id,label=(id:string)=>id){
 const active=new Set<object>()
 const inputs=new Set<string>()
 let count=0
 if(property&&!lengthProperty(property))throw Error('Expected a geometry property · '+property)
 function read(node:StyleValue):{unit:'px'|'ratio';value:number;detail:string;path:string}{
  if(++count>63||active.size>12)throw Error('Geometry expression limit')
  if(typeof node==='number'&&Number.isFinite(node))return {unit:'ratio',value:node,detail:String(node),path:''}
  if(!node||typeof node!=='object'||'input' in node)throw Error('Unsupported runtime or non-finite length input')
  if(active.has(node))throw Error('Cyclic geometry expression')
  if('token' in node){
   const path=local(node.token)
   if(property&&(Object.keys(node).length!==1||typeof path!=='string'||
     !dimensions.has(tokenKind(path)??'')&&!/^[a-zA-Z0-9_-]+\/(line-height|font-size)$/.test(path)))
     throw Error('Expected an absolute px dimension · '+path)
   const value=resolve?resolve(path):0
   if(!Number.isFinite(value))throw Error('Missing px dimension · '+path)
   inputs.add(path)
   return {unit:'px',value,detail:label(path),path}
  }
  if(node.op==='linearGradient'||!Object.hasOwn(symbols,node.op)||!Array.isArray(node.args)||node.args.length!==2||Object.keys(node).length!==2)
   throw Error('Unsupported geometry operation')
  active.add(node)
  const a=read(node.args[0]),b=read(node.args[1])
  active.delete(node)
  const op=node.op
  if(property&&(a.unit!=='px'||b.unit!==(op==='multiply'||op==='divide'?'ratio':'px')))
   throw Error('Incompatible units · '+a.unit+' '+op+' '+b.unit)
  if(op==='divide'&&b.value===0)throw Error('Geometry division by zero')
  const value=op==='multiply'?a.value*b.value:op==='divide'?a.value/b.value:op==='add'?a.value+b.value:
    op==='subtract'?a.value-b.value:op==='min'?Math.min(a.value,b.value):Math.max(a.value,b.value)
  if(!Number.isFinite(value))throw Error('Non-finite geometry result')
  return {unit:a.unit,value,path:a.path||b.path,detail:'('+a.detail+' '+symbols[op]+' '+b.detail+')'}
 }
 const result=read(root)
 if(property&&result.unit!=='px')throw Error('Expected a px result')
 if(property&&resolve&&result.value<0&&property!=='outlineOffset')throw Error('Negative geometry · '+property+' · '+result.detail)
 return {...result,inputs:[...inputs],calculated:isDerived(root)||typeof root==='number'}
}
