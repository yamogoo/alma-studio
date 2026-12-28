import {rgbToOklch} from './engine.js'

type RGBA={r:number;g:number;b:number;a:number};
const parse=(hex:string):RGBA|undefined=>{if(!/^#[\da-f]{6}([\da-f]{2})?$/i.test(hex))return;return{r:parseInt(hex.slice(1,3),16)/255,g:parseInt(hex.slice(3,5),16)/255,b:parseInt(hex.slice(5,7),16)/255,a:hex.length===9?parseInt(hex.slice(7),16)/255:1}};
const over=(front:RGBA,back:RGBA):RGBA=>({r:front.r*front.a+back.r*(1-front.a),g:front.g*front.a+back.g*(1-front.a),b:front.b*front.a+back.b*(1-front.a),a:1});
const luminance=(color:RGBA)=>{const linear=(c:number)=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4;return .2126*linear(color.r)+.7152*linear(color.g)+.0722*linear(color.b)};


function ratio(ink:RGBA,background:RGBA) {
  const a=luminance(ink), b=luminance(background)
  return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)
}
function perceptual(color:RGBA) {
  const {l,c,h}=rgbToOklch({r:color.r*255,g:color.g*255,b:color.b*255})
  return [l,c*Math.cos(h),c*Math.sin(h)]
}
interface Tone {name:string;step:number}
function rank<T extends Tone>(candidate:T,color:RGBA,intended:number[]|undefined,from:number|undefined,familyRank=0){
  const distance=intended?Math.hypot(...perceptual(color).map((v,i)=>v-intended[i])):0
  return {candidate,familyRank,distance,stepDistance:from===undefined?0:Math.abs(candidate.step-from)}
}
function compare(a:ReturnType<typeof rank>,b:ReturnType<typeof rank>){
  return a.familyRank-b.familyRank||a.distance-b.distance||a.stepDistance-b.stepDistance||a.candidate.name.localeCompare(b.candidate.name)
}
/** @internal Shared by Core and the standalone generator. */
export const contrastMath={parse,over,luminance,ratio,perceptual,rank,compare}
