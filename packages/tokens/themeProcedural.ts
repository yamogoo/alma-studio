import type {MaterialPreset} from './themeMaterials'

export const algorithms={
  gradient:'originX originY angle contrast detail flow intensity scale softness warp',
  animatedGradient:'pointerSize blend count drift intensity size softness warp',
  meshGradient:'points angle contrast detail drift intensity scale softness spread warp',
  silk:'angle lightAngle detail folds intensity scale sheen softness',
  mercury:'angle contrast distortion intensity polish scale viscosity',
  blinds:'angle count depth intensity scale sheen softness spotlight stagger tilt',
  ink:'curl density detail diffusion direction intensity scale spread stir',
  hologram:'angle bands detail folds intensity scale sheen shift sparkle',
  heatmap:'contours contrast detail intensity levels lines radius scale spread trail',
  reactiveGlass:'intensity transmission thickness roughness refraction bevelWidth bevelSoftness specularIntensity specularSharpness ambientReflection edgeHighlight edgeSoftness lighting scattering scatteringRadius absorption reflectivity edgeReflectivity spread falloff maxIntensity smoothing',
} as const
export type Algorithm=keyof typeof algorithms
export const algorithmIds=Object.keys(algorithms) as Algorithm[]
export type Playback='static'|'animated'|'interactive'
export type Quality='auto'|'low'|'medium'|'high'
export interface Procedure {
  algorithm:Algorithm
  colors:string[]
  playback:Playback
  paused:boolean
  gradient:'linear'|'radial'|'conic'
  values:Record<string,number>
}
export type ProcedurePatch=Partial<Procedure>
export type LightSource={
  enabled?:boolean;type?:'point'|'area'|'directional';color:string;intensity:number;radius:number;falloff:number
  origin?:[number,number];offset?:[number,number];channels?:{scattering?:boolean;reflection?:boolean;edgeReflection?:boolean}
}
export const lightContract={
  emitters:['badge','button','surface','shape','card'],receiver:'reactiveGlass',
  types:['point','area','directional'],policies:['inherit','isolate','merge'],
  channels:['scattering','reflection','edgeReflection'],color:['resolvedSurface.background','color.*','css'],
  parameters:{intensity:[0,4,1],radius:[1,4096,160],falloff:[.1,8,1],originX:[0,1,.5],originY:[0,1,.5],offsetX:[-4096,4096,0],offsetY:[-4096,4096,0]},
} as const
export type LightPolicy='inherit'|'isolate'|'merge'
const shared='seed speed opacity grain fade phase reverse influence pointerSmoothing'
const specs:Record<string,[number,number,number,number,string?]>={
 seed:[0,65535,1,1],speed:[0,5,.01,.42],phase:[0,1,.01,0],reverse:[0,1,1,0],fade:[0,1,.01,0],
 opacity:[0,1,.01,1],grain:[0,1,.01,.04],pointerSmoothing:[0,.99,.01,.8],lighting:[0,1,1,1],
 angle:[0,360,1,35,'deg'],lightAngle:[0,360,1,120,'deg'],direction:[0,360,1,60,'deg'],
 scale:[.1,6,.01,1],detail:[1,8,1,4],points:[2,8,1,5],count:[2,32,1,8],bands:[1,40,1,12],
 folds:[.1,15,.1,5],levels:[2,24,1,10],intensity:[0,2,.01,1],contrast:[0,2,.01,1],
 scatteringRadius:[1,256,1,84,'px'],bevelWidth:[.5,32,.5,5,'px'],thickness:[.5,40,.5,8,'px'],
 maxIntensity:[0,4,.01,1],falloff:[.1,6,.01,2],smoothing:[0,.99,.01,.7],radius:[.01,1,.01,.55]
}
export function procedureSchema(id:Algorithm){
 if(!Object.hasOwn(algorithms,id))throw Error('Unknown material algorithm '+id)
 return Object.fromEntries((shared+' '+algorithms[id]).split(' ').map(key=>{
   const [min,max,step,value,unit='ratio']=specs[key]??[0,1,.01,.5]
   const name=key.replace(/[A-Z]/g,c=>' '+c.toLowerCase())
   return [key,{type:'number',name,description:id+' · '+name,min,max,step,value,unit,
     animatable:!['seed','reverse','lighting','points','count','levels','detail'].includes(key),
     token:unit==='px'?'dimension':key==='speed'?'duration':unit==='ratio'&&max<=1?'opacity':undefined}]
 }))
}
export function procedure(patch:ProcedurePatch):Procedure{
 const algorithm=patch.algorithm!
 const schema=procedureSchema(algorithm)
 const values=Object.fromEntries(Object.entries(schema).map(([k,s])=>[k,s.value]))
 for(const [key,v] of Object.entries(patch.values??{})){
   const rule=schema[key]
   if(!Object.hasOwn(schema,key)||!Number.isFinite(v)||v<rule.min||v>rule.max||rule.step===1&&!Number.isInteger(v))
     throw Error('Invalid '+algorithm+' parameter '+key)
   values[key]=v
 }
 const {colors,playback='static',paused=false,gradient='linear'}=patch
 if(!Array.isArray(colors)||colors.length<2||colors.length>8||colors.some(c=>typeof c!=='string'||!/^#[\da-f]{6}([\da-f]{2})?$/i.test(c)))throw Error('Expected 2–8 material colors')
 if(!['static','animated','interactive'].includes(playback)||typeof paused!=='boolean'||!['linear','radial','conic'].includes(gradient))throw Error('Invalid playback or gradient')
 return {algorithm,colors,playback,paused,gradient,values}
}
const names:Record<Algorithm,string[]>={
 gradient:['Stream','Aurora','Dusk'],animatedGradient:['Bloom','Atmosphere','Pulse'],meshGradient:['Bloom','Horizon','Nebula'],
 silk:['Satin','Velvet','Pearl'],mercury:['Chrome','Titanium','Liquid Gold'],blinds:['Sunset','Prism','Frost'],
 ink:['Plume','Ocean','Marble'],hologram:['Foil','Iridescent','Spectrum'],heatmap:['Thermal','Plasma','Contour'],
 reactiveGlass:['Obsidian','Frost','Smoked','Crystal','Neon','Ambient','Midnight']
}
const palettes=[
 '141c3d 2276cd 51dccd d5fff4','231653 5585d0 a4edb9 fceda5','291740 a64770 fca58f fbe8cf',
 '472268 f35b93 ffcb79 97bbe3','131d46 367fae a9e0eb eae0f3','142f3c e23e69 e3b966 aadaf0',
 '5a36a6 f26092 f6aa8e 63afe0','242b51 536991 d5ac99 eadfc8','12192b 355097 8c68e9 8ae6ff',
 '3d163b d16983 f8d7b9','141323 4d265b d392b7','667388 b7ccdb fff4de',
 '121921 7d93ab f2f8ff 36445c','171c27 526073 c6ced4 4f4c5a','341a11 b57731 fff1bc 6c3b16',
 '2e2049 c84e5b f9c589','162b56 59c4d8 ea98d6 f0e9ae','586987 bed4dc ebf7ff',
 '181025 8c52ae e3acdc','0b2839 146e93 81dedb','363842 99a0ac faf5f2',
 '25233a 5aa0bd eae4fc','526ed8 c48ad2 6eccbb f1daa5','7543cc e84f88 ecbe69 70deae',
 '151257 9c177b f25927 fef5a8','160c3c 6842cc f06c91 fbe399','132a33 286065 a2cecc',
 '0b1322 91b6ee','f4f9ff d9ecff','25272e cdd1db','deefff ffffff','190d32 fe54c4','59636e d1daea','0a142a 6c93d9'
]
export const systemProcedures:Record<string,MaterialPreset>={}
let index=0
for(const algorithm of algorithmIds)names[algorithm].forEach((name,i)=>{
 const id='module://proceduralMaterials/'+algorithm+'/'+name.toLowerCase().replaceAll(' ','-')
 const colors=palettes[index++].split(' ').map(hex=>'#'+hex)
 const glass=algorithm==='reactiveGlass'
 const values:Record<string,number>={seed:index,phase:i*.1,speed:.2+i*.08}
 if(glass)Object.assign(values,{transmission:[.45,.65,.24,.94,.75,.6,.38][i],edgeReflectivity:[.75,.5,.3,1,1,.25,.4][i],scattering:i===4?1:.45})
 systemProcedures[id]={label:algorithm.replace(/[A-Z]/g,c=>' '+c.toLowerCase())+' · '+name,kind:'procedural',
   procedure:{algorithm,colors,values,playback:glass?'interactive':i===0?'static':i===1?'animated':'interactive'},
   fallback:glass?'frostedGlass':'none',tintOpacity:.12,...glass&&{blur:{unit:'px',value:[14,22,10,4,12,18,16][i]}}}
})
export function procedureCss(p:Procedure){
 if(p.algorithm!=='gradient'||p.playback!=='static'||p.values.warp||p.values.grain||p.values.fade||p.values.scale!==1||p.values.contrast!==1||p.values.intensity!==1)return
 const v=p.values,origin='at '+v.originX*100+'% '+v.originY*100+'%'
 return p.gradient+'-gradient('+(p.gradient==='linear'?v.angle+'deg':p.gradient==='conic'?'from '+v.angle+'deg '+origin:origin)+','+p.colors.join(',')+')'
}
