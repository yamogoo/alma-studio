import {effectiveSteps,originalPath,scalePath,scaleStatus} from '@alma-tokens/core-tokens/scale-contract'
import Color from 'colorjs.io'
import type {ColorToken,ThemeBuilderConfig} from './domain'

type Colors=ThemeBuilderConfig['colors']
function previewHex(value:string){
 if(/^#[a-f0-9]{6}(?:[a-f0-9]{2})?$/i.test(value))return value
 // The classic evaluator consumes sRGB bytes. Retain the exact source for
 // delivery, including wide-gamut values that cannot fit in sRGB.
 return new Color(value).to('srgb').toString({format:'hex',collapse:false})
}

export function referenceTokens(colors:Colors,appearance:string):ColorToken[]{
 if(!colors.referenceScales)return []
 if(colors.referenceScales.version!==1)throw Error('Unknown reference scale version')
 const output:ColorToken[]=[]
 const ids=new Set<string>(),names=new Set<string>()
 function add(token:ColorToken){
  if(ids.has(token.id)||names.has(token.name))throw Error('Duplicate reference identity '+token.name)
  ids.add(token.id)
  names.add(token.name)
  output.push(token)
 }
 for(const source of colors.sources)
  add({id:source.id,name:originalPath(source),step:0,hex:source.hex,nativeKey:source.id,nativeValue:source.hex})
 for(const scale of colors.referenceScales.scales){
  const entry=scale.scopes[appearance]??scale.scopes['']
  if(!entry)continue
  const families=entry.generated?.families
  if(!families||!Object.keys(families).length)throw Error('Missing committed output for scale '+scale.key+' · '+appearance)
  const steps=effectiveSteps(entry)
  if(!steps.length||Object.values(families).some(steps=>!Object.keys(steps).length))
   throw Error('Missing committed steps for scale '+scale.key+' · '+appearance)
  for(const key of Object.keys(entry.overrides)){
   if(!steps.some(step=>step.key===key))throw Error('Missing committed color '+scalePath(scale,key))
  }
  for(const {key,value} of steps){
   if(!/^[a-z0-9-]+\/[a-z0-9-]+$/i.test(key)||typeof value!=='string')throw Error('Invalid scale step '+scalePath(scale,key))
   const nativeKey=key.slice(key.lastIndexOf('/')+1)
   add({id:scale.id+'/'+key,name:scalePath(scale,key),step:/^\d+$/.test(nativeKey)?Number(nativeKey):0,
    hex:previewHex(value),nativeKey,nativeValue:value})
  }
 }
 return output
}

export function referenceWarnings(colors:Colors,appearance:string){
 return (colors.referenceScales?.scales??[]).flatMap(scale=>{
  const entry=scale.scopes[appearance]??scale.scopes['']
  if(!entry||!scaleStatus(colors,entry).stale)return []
  return [{id:'stale-scale/'+scale.id+'/'+appearance,severity:'warning' as const,path:'colors/primitive/scale/'+scale.key,
   message:scale.label+' uses saved steps. Review regeneration with '+entry.recipe!.provider.id+' '+entry.recipe!.provider.upstream+'.'}]
 })
}

export function nativeOklch(value:string){
 const color=new Color(value).to('oklch')
 const [l,c,h]=color.coords.map(Number)
 // Matrix conversion of sRGB and Display P3 white can exceed 1 by up to two ULPs.
 const lightness=l>1&&l<=1+2*Number.EPSILON?1:l
 const result={colorSpace:'oklch' as const,components:[lightness,c,Number.isNaN(h)?0:h],alpha:Number(color.alpha)}
 if(![...result.components,result.alpha].every(Number.isFinite))throw Error('Invalid reference color '+value)
 return result
}
