import {generateRadixColors} from './radix.ts'
import {adapter,steps,keyed} from '../adapter.mjs'
const keys=steps(1,12)
const outputs={
 accentScale:keys,accentScaleAlpha:keys,accentScaleWideGamut:keys,accentScaleAlphaWideGamut:keys,accentContrast:['value'],
 grayScale:keys,grayScaleAlpha:keys,grayScaleWideGamut:keys,grayScaleAlphaWideGamut:keys,
 graySurface:['value'],graySurfaceWideGamut:['value'],accentSurface:['value'],accentSurfaceWideGamut:['value'],background:['value']
}
export const radix=()=>adapter('radix','Radix Colors','6d092088a8569245ea49725f1ddb49caecb15459',outputs,({mode,inputs})=>{
 const colors=generateRadixColors({appearance:mode,accent:inputs.seed,gray:inputs.gray,background:inputs.background})
 return {families:Object.fromEntries(Object.entries(colors).map(([name,value])=>[
  name,Array.isArray(value)?keyed(keys,value):{value}
 ]))}
},{inputs:{seed:'color',gray:'color',background:'color'}})
