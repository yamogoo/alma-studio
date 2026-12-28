import {contrastMath} from './contrast.js'
import type {ColorManifest,ColorScale} from './runtime.js'

type Choice = NonNullable<ColorManifest['choices']>[number]
export function validateChoices(manifest:ColorManifest,variables:Set<string>) {
  if(manifest.choices===undefined)return
  if(!Array.isArray(manifest.choices))throw Error('Invalid color choices')
  for(const choice of manifest.choices){
    const {variable,role,minimum,from,layers,underlay,preflight}=choice
    const stops=Object.hasOwn(manifest.roles,role)&&manifest.roles[role].stops
    const valid=(step:number)=>stops&&stops.some(s=>s.step===step)
    if(!variable.startsWith('--'+manifest.prefix+'-color-auto-')||!/^--[\w-]+$/.test(variable)||variables.has(variable)
      ||!valid(from)||!valid(underlay)||preflight!==undefined&&!valid(preflight)
      ||!Number.isFinite(minimum)||minimum<1||minimum>21||!Array.isArray(layers)||!layers.length
      ||layers.some(([step,alpha])=>!valid(step)||!Number.isFinite(alpha)||alpha<0||alpha>1))
      throw Error('Invalid automatic color choice '+variable)
    variables.add(variable)
  }
}

// Core has already reduced the graph to ordered, same-role solid layers.
// Never infer authorship from the selected stop. Use unrounded sRGB ratios.
export function selectTone(choice:Choice,solid:ColorScale['solid']){
  const {parse,over,perceptual,ratio,rank,compare}=contrastMath
  const color=(step:number)=>parse(solid[step])!
  const choose=(from:number,background:ReturnType<typeof color>)=>{
    if(ratio(color(from),background)>=choice.minimum)return from
    const lab=perceptual(color(from))
    const candidates=Object.keys(solid).map(Number).filter(step=>ratio(color(step),background)>=choice.minimum)
    return candidates.map(step=>rank({name:String(step),step},color(step),lab,from)).sort(compare)[0]?.candidate.step
  }
  const intended=choice.preflight===undefined?choice.from:choose(choice.from,color(choice.preflight))??choice.from
  const background=choice.layers.reduce((back,[step,a])=>over({...color(step),a},back),color(choice.underlay))
  return choose(intended,background)
}
