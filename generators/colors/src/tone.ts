// Alma generation algorithms, copyright 2026 Misha Grebennikov; MIT licensed.
import {argbFromHex,Hct} from '@material/material-color-utilities'

/** Material's HCT solver accepts 8-bit sRGB. Alpha stays with the caller. */
export function shiftHctTone(rgb:readonly number[],points:number){
  if(rgb.length!==3||!rgb.every(c=>Number.isFinite(c)&&c>=0&&c<=1)||!Number.isFinite(points))
    throw Error('Expected finite sRGB channels and HCT tone points')
  const input=Hct.fromInt(argbFromHex('#'+rgb.map(c=>Math.round(c*255).toString(16).padStart(2,'0')).join('')))
  const requested=input.tone+points
  if(requested<0||requested>100)throw Error('Requested HCT tone outside [0, 100]: '+requested)
  const output=points===0?input:Hct.from(input.hue,input.chroma,requested)
  const components=points===0?[...rgb]:[16,8,0].map(n=>((output.toInt()>>>n)&255)/255)
  return {components,requested,achieved:output.tone}
}
