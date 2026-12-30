import {TonalPalette,argbFromHex,hexFromArgb} from '@material/material-color-utilities'
import {adapter,steps} from '../adapter.mjs'
const tones=steps(0,101)
export const material=()=>adapter('material','HCT (MD3)','0.4.0',{tone:tones},({inputs,parameters})=>{
 const palette=TonalPalette.fromInt(argbFromHex(inputs.seed))
 const keys=parameters.tones??tones
 return {families:{tone:Object.fromEntries(keys.map(key=>[key,hexFromArgb(palette.tone(Number(key)))]))}}
},{parameters:{tones:{type:'steps',min:0,max:100}}})
