import {contrastMath} from '@alma-tokens/colors'
import type {FunctionLibrary} from './functions'
const ink={colorSpace:'srgb',components:[0,0,0]}
const paper={colorSpace:'srgb',components:[1,1,1]}
export function accessibility():FunctionLibrary{
 return {id:'accessibility',version:1,functions:[{
  id:'accessibility.contrastRatio',version:1,result:'number',
  label:{en:'Contrast ratio',ru:'Контрастность'},aliases:['WCAG'],
  description:{en:'sRGB contrast over an opaque background',ru:'Контраст sRGB на непрозрачном фоне'},
  parameters:[{id:'foreground',kind:'color'},{id:'background',kind:'color'}],
  example:{args:[ink,paper],expected:21,invalid:[ink,{...paper,alpha:.5}]},
  evaluate(args){
   const [front,back]=args.map(value=>{
    const {components:[r,g,b],alpha:a=1,colorSpace}=value as typeof ink & {alpha?:number}
    if(colorSpace!=='srgb'||![r,g,b].every(c=>c>=0&&c<=1))throw Error('Expected sRGB')
    return {r,g,b,a}
   })
   if(back.a!==1)throw Error('Expected opaque background')
   return contrastMath.ratio(contrastMath.over(front,back),back)
  }
 }]}
}
