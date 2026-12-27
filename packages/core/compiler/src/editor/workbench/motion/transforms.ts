import {spatialFoundation,spatialValue,type SpatialToken,type SpatialValues} from '@alma-tokens/foundations'
export {spatialFoundation,type SpatialToken,type SpatialValues}
export const spatialChannels={
 translateX:'depth',translateY:'depth',translateZ:'depth',rotateX:'rotation',rotateY:'rotation',rotateZ:'rotation',
 scaleX:'scale',scaleY:'scale',scaleZ:'scale',perspective:'perspective'
} as const
export type SpatialChannel=keyof typeof spatialChannels
export const origins=['center','left','right','top','bottom','top left','top right','bottom left','bottom right'] as const
export const modes={transformStyle:['flat','preserve-3d'],backfaceVisibility:['visible','hidden'],transformOrigin:origins,perspectiveOrigin:origins} as const
export type Transform=Partial<Record<SpatialChannel,number|SpatialToken>> & {[K in keyof typeof modes]?:typeof modes[K][number]}
export const spatialKeys=Object.keys(spatialChannels) as SpatialChannel[]
export function spatialNumber(channel:SpatialChannel,value:number|SpatialToken,tokens?:SpatialValues){
 const group=spatialChannels[channel]
 if(typeof value==='string'&&value.split('/')[1]!==group)throw Error('Incompatible spatial binding '+channel)
 const n=typeof value==='string'?spatialValue(value,tokens):value
 if(typeof n!=='number'||!Number.isFinite(n)||((group==='perspective'||group==='scale')&&n<=0))throw Error('Invalid spatial value '+channel)
 return n
}
export function transformStyle(input:Transform,tokens?:SpatialValues){
 const css:Record<string,string>={}
 const values:Partial<Record<SpatialChannel,string>>={}
 for(const k of Object.keys(modes) as (keyof typeof modes)[]){
   const v=input[k]
   if(v===undefined)continue
   if(!(modes[k] as readonly string[]).includes(v))throw Error('Invalid spatial mode '+k)
   css[k]=v
 }
 for(const k of spatialKeys){
   const value=input[k]
   if(value===undefined)continue
   const n=spatialNumber(k,value,tokens)
   const group=spatialChannels[k]
   values[k]=n+(group==='rotation'?'deg':group==='scale'?'':'px')
 }
 const {translateX='0px',translateY='0px',translateZ='0px',rotateX='0deg',rotateY='0deg',rotateZ='0deg',scaleX='1',scaleY='1',scaleZ='1',perspective}=values
 if(perspective)css.perspective=perspective
 if(Object.keys(values).some(k=>k!=='perspective'))
   css.transform='translate3d('+[translateX,translateY,translateZ].join(',')+') rotateX('+rotateX+') rotateY('+rotateY+') rotateZ('+rotateZ+') scale3d('+[scaleX,scaleY,scaleZ].join(',')+')'
 return css
}
export function flattening(style:Record<string,string|undefined>){
 if(style.transformStyle!=='preserve-3d')return []
 return ['overflow','filter','backdropFilter','maskImage','clipPath','opacity','isolation'].filter(key=>{
   const v=style[key]
   return v&&!(key==='overflow'?['clip','visible'].includes(v):key==='opacity'?Number(v)>=1:['none','auto'].includes(v))
 })
}
export const spatialContract={version:1,channels:spatialChannels,modes,foundation:spatialFoundation,order:['translate3d','rotateX','rotateY','rotateZ','scale3d'],
 constraints:['local targets only','filters, opacity, masks and clipping can flatten 3D','portals establish another coordinate space']}
