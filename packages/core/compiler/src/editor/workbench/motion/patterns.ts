import {spatialKeys,spatialContract,spatialChannels,spatialNumber,type SpatialChannel,type SpatialToken,type SpatialValues} from './transforms'
import type {Definition,Product} from '../product/contracts/model'
import {easing,easingTokens,type Easings,type Easing} from './easing'
import {channels,signals} from './rules'

export const properties={...channels,...spatialChannels,playbackProgress:'Playback progress',playbackSpeed:'Playback speed',width:'Width',height:'Height',blur:'Blur',borderRadius:'Corner radius',
 cornerSmoothing:'Corner smoothing',lightIntensity:'Light intensity',materialSpeed:'Material speed',materialOpacity:'Material opacity'}
export type Property=keyof typeof properties
export type Reference=number|string
type Values=Partial<Record<Property,Reference>>
export type Frame={at?:number;values?:Values;easing?:Easing}
export type Track={name?:string;frames?:Record<string,Frame|null>;start?:number;end?:number;easing?:Easing}
export type Parameter={property:Property;value:Reference;exposed?:boolean;locked?:boolean;min?:number;max?:number}
export type Pattern={name:string;description?:string;base?:string;duration?:string;easing?:Easing;tracks?:Record<string,Track|null>;parameters?:Record<string,Parameter>}
export type Library={spatial?:SpatialValues;patterns?:Record<string,Pattern>;easings?:Easings;tokens?:Record<string,number>}
export type Trigger={source:string;from?:string|boolean|number;to?:string|boolean|number}
export type Assignment={id:string;part:string;pattern:string;trigger:Trigger;delay?:string;stagger?:string;after?:string;
 policy?:'interrupt'|'restart'|'reverse'|'finish';bindings?:Record<string,string>}
export type Snapshot=Partial<Record<Property,number>>
export const durations=Object.fromEntries([0,80,120,160,180,200,240,300,320,750,1280,3750].map(v=>['motion/duration/d'+v,v]))
const standard='motion/easing/standard'
const range=(from:Values,to:Values):Track=>({frames:{start:{at:0,values:from},end:{at:1,values:to}}})
export const primitives:Record<string,Pattern>={
 playback:{name:'Playback',tracks:{progress:range({playbackProgress:0},{playbackProgress:1})}},
 recess:{name:'Context recession',tracks:{transform:range({translateZ:'spatial/depth/base',scale:'spatial/scale/base'},{translateZ:'spatial/depth/recessed',scale:'spatial/scale/recessed'})}},
 sheetRise:{name:'Sheet presentation',tracks:{transform:range({translateY:'spatial/depth/foreground',opacity:0},{translateY:0,opacity:1})}},
 flip:{name:'Card flip',tracks:{rotation:range({rotateY:0},{rotateY:'spatial/rotation/flip'})}},
 parallax:{name:'Parallax',tracks:{depth:range({translateZ:0,translateX:0},{translateZ:'spatial/depth/recessed',translateX:'spatial/depth/raised'})}},
 depthIn:{name:'Navigation push',tracks:{depth:range({translateZ:'spatial/depth/foreground',opacity:0},{translateZ:0,opacity:1})}},
 depthOut:{name:'Navigation pop',tracks:{depth:range({translateZ:0,opacity:1},{translateZ:'spatial/depth/far',opacity:0})}},
 reveal:{name:'Perspective reveal',tracks:{perspective:range({perspective:'spatial/perspective/near',rotateX:'spatial/rotation/moderate'},{perspective:'spatial/perspective/far',rotateX:0})}},
 carousel:{name:'Spatial carousel',tracks:{turn:range({rotateY:0,translateX:0,translateZ:0},{rotateY:'spatial/rotation/strong',translateX:'spatial/depth/foreground',translateZ:'spatial/depth/recessed'})}},
 switcher:{name:'App switcher',base:'recess',tracks:{turn:range({rotateY:0},{rotateY:'spatial/rotation/moderate'})}},
 scale:{name:'Scale',description:'Scale from the rest state',parameters:{amount:{property:'scale',value:.93,min:.1,max:3,exposed:true}},tracks:{size:range({scale:1},{scale:'$amount'})}},
 press:{name:'Press',base:'scale',duration:'motion/duration/d80',easing:'motion/easing/exit'},
 release:{name:'Release',base:'scale',tracks:{size:range({scale:'$amount'},{scale:1})}},
 fade:{name:'Fade',tracks:{alpha:range({opacity:0},{opacity:1})}},
 disappear:{name:'Disappear',base:'fade',tracks:{alpha:range({opacity:1},{opacity:0})}},
 popIn:{name:'Pop in',base:'fade',description:'Reveal with an overshoot and independent focus',duration:'motion/duration/d320',
  tracks:{transform:{frames:{...range({scale:.85,y:16},{scale:1,y:0}).frames,peak:{at:.65,values:{scale:1.05,y:0}}}},
   alpha:{end:.4},focus:{...range({blur:8},{blur:0}),easing:'motion/easing/enter'}}},
 resize:{name:'Resize',tracks:{bounds:range({width:'previous'},{width:'next'})}},
 translate:{name:'Translate',tracks:{position:range({x:16},{x:0})}},
 rotate:{name:'Rotate',tracks:{angle:range({rotate:0},{rotate:90})}},
 slideIn:{name:'Slide in',tracks:{position:range({x:'previous',y:'previous'},{x:0,y:0})}},
 slideOut:{name:'Slide out',tracks:{position:range({x:0,y:0},{x:'next',y:'next'})}},
 navigate:{name:'Navigate',base:'translate',tracks:{alpha:range({opacity:0},{opacity:1})}},
 smooth:{name:'Smooth corners',tracks:{corners:range({cornerSmoothing:0},{cornerSmoothing:1})}},
 illuminate:{name:'Illuminate',tracks:{light:range({lightIntensity:0},{lightIntensity:1})}},
 wake:{name:'Wake material',tracks:{speed:range({materialSpeed:0},{materialSpeed:1})}}
}
export function motionLibrary(product:Product):Library{
 const base=product.extends?.motionLibrary,local=product.motionLibrary
 return {spatial:{...base?.spatial,...local?.spatial},patterns:{...base?.patterns,...local?.patterns},easings:{...base?.easings,...local?.easings},tokens:{...base?.tokens,...local?.tokens}}
}
function valid(id:string){
 if(typeof id!=='string'||!/^[a-zA-Z0-9][\w./-]*$/.test(id)||id in Object.prototype)throw Error('Invalid motion identity '+id)
}
export function resolvePattern(library:Library,id:string,seen=new Set<string>()):Pattern{
 valid(id)
 if(seen.has(id))throw Error('Circular pattern '+id)
 seen.add(id)
 if(library.patterns?.[id]&&Object.hasOwn(primitives,id))throw Error('Derive a new pattern instead of replacing '+id)
 const patch=library.patterns?.[id]??primitives[id]
 if(!patch?.name?.trim())throw Error('Unknown pattern '+id)
 const base:Pattern=patch.base?resolvePattern(library,patch.base,seen):{name:id,duration:'motion/duration/d160',easing:standard}
 const tracks={...base.tracks},parameters={...base.parameters}
 for(const [key,parameter] of Object.entries(patch.parameters??{})){
   valid(key)
   if(parameters[key]?.locked)throw Error('Locked parameter '+key)
   parameters[key]={...parameters[key],...parameter}
 }
 for(const [key,track] of Object.entries(patch.tracks??{})){
   valid(key)
   if(!track){
     if(!tracks[key])throw Error('Unknown inherited track '+key)
     delete tracks[key];continue
   }
   const frames={...tracks[key]?.frames}
   for(const [name,frame] of Object.entries(track.frames??{})){
     valid(name)
     if(!frame){
       if(!frames[name])throw Error('Unknown inherited frame '+name)
       delete frames[name];continue
     }
     frames[name]={...frames[name],...frame,values:{...frames[name]?.values,...frame.values}}
   }
   tracks[key]={...tracks[key],...track,frames}
 }
 return {...base,...patch,tracks,parameters}
}
function scalar(key:string,value:unknown){
 if(typeof value!=='number'||!Number.isFinite(value))throw Error('Missing numeric value '+key)
 return value
}
function duration(key:string,tokens:Record<string,number>){
 if(!key.startsWith('motion/duration/'))throw Error('Invalid duration '+key)
 const n=scalar(key,tokens[key]??durations[key])
 if(n<0)throw Error('Negative duration')
 return n
}
function propertyValue(key:Property,n:number,clamp=false){
 if(!Object.hasOwn(properties,key))throw Error('Unknown motion property '+key)
 if(Object.hasOwn(spatialChannels,key))return spatialNumber(key as SpatialChannel,n)
 const min=key==='scale'||key==='playbackSpeed'?.0001:['x','y','rotate'].includes(key)?-Infinity:0
 const max=['playbackProgress','opacity','cornerSmoothing','materialOpacity'].includes(key)?1:Infinity
 if(!clamp&&(n<min||n>max))throw Error('Invalid motion value '+key)
 return Math.max(min,Math.min(max,n))
}
function compatible(key:Property,ref:string){
 const group=ref.split(/[./]/)[0]
 return ['opacity','cornerSmoothing','materialOpacity'].includes(key)?group==='opacity':
 ['scale','rotate','lightIntensity','materialSpeed'].includes(key)?ref.startsWith('motion/'+key+'/'):
 ['spacing','radius','blur','sizing'].includes(group)
}
export function compilePattern(library:Library,id:string,bindings:Record<string,string>={},previous:Snapshot={},next:Snapshot={}){
 const pattern=resolvePattern(library,id)
 const tokens=library.tokens??{}
 const length=duration(pattern.duration!,tokens)
 const params=pattern.parameters??{}
 for(const [key,ref] of Object.entries(bindings)){
   if(!params[key]?.exposed||params[key].locked||typeof ref!=='string'||ref.startsWith('$'))throw Error('Locked or unknown binding '+key)
 }
 function value(key:Property,ref:Reference):number{
   if(typeof ref==='number')return propertyValue(key,scalar(key,ref))
   if(ref==='previous'||ref==='next')return propertyValue(key,scalar(key,(ref==='previous'?previous:next)[key]))
   if(typeof ref!=='string')throw Error('Invalid reference')
   if(ref.startsWith('$')){
     const name=ref.slice(1),p=params[name]
     if(!p||p.property!==key||String(p.value).startsWith('$'))throw Error('Invalid parameter '+name)
     const n=value(key,bindings[name]??p.value)
     if(n<(p.min??-Infinity)||n>(p.max??Infinity))throw Error('Parameter outside limits '+name)
     return n
   }
   if(ref.startsWith('spatial/')&&(key==='scale'||Object.hasOwn(spatialChannels,key)))return spatialNumber(key==='scale'?'scaleX':key as SpatialChannel,ref as SpatialToken,library.spatial)
   if(!compatible(key,ref))throw Error('Incompatible token '+ref)
   return propertyValue(key,scalar(ref,tokens[ref]))
 }
 for(const [key,p] of Object.entries(params)){
   if(p.min!==undefined)scalar(key,p.min)
   if(p.max!==undefined)scalar(key,p.max)
   value(p.property,'$'+key)
 }
 const owned=new Set<Property>()
 const tracks=Object.entries(pattern.tracks??{}).map(([name,track])=>{
   const {start=0,end=1}=track!
   if(!(start>=0&&end<=1&&start<end))throw Error('Invalid track range '+name)
   const frames=Object.values(track!.frames??{}).map(f=>({
     at:scalar(name,f?.at),values:Object.fromEntries(Object.entries(f?.values??{}).map(([k,v])=>[k,value(k as Property,v)])),
     curve:easing(f?.easing??track!.easing??pattern.easing!,library.easings)
   })).sort((a,b)=>a.at-b.at)
   if(frames.length<2||frames[0].at!==0||frames.at(-1)!.at!==1)throw Error('Missing endpoints '+name)
   const keys=Object.keys(frames[0].values) as Property[]
   if(!keys.length||frames.some((f,i)=>i&&f.at===frames[i-1].at||Object.keys(f.values).length!==keys.length||keys.some(k=>!Object.hasOwn(f.values,k))))throw Error('Conflicting offsets or missing values '+name)
   for(const k of keys){
     if(owned.has(k))throw Error('Duplicate motion property '+k)
     owned.add(k)
   }
   return {frames,keys,start,end}
 })
 if(!tracks.length)throw Error('Empty motion pattern')
 function sample(t:number):Snapshot{
   const result:Snapshot={}
   for(const {frames,keys,start,end} of tracks){
     const pos=Math.min(1,Math.max(0,(t-start)/(end-start)))
     const i=Math.max(1,frames.findIndex(f=>f.at>=pos))
     const a=frames[i-1],b=frames[i]
     const f=pos===b.at?1:a.curve((pos-a.at)/(b.at-a.at))
     for(const k of keys)result[k]=propertyValue(k,a.values[k]+f*(b.values[k]-a.values[k]),true)
   }
   return result
 }
 return {sample,length,properties:[...owned],pattern}
}
export function timeline(library:Library,items:Assignment[],snapshots:Record<string,{previous:Snapshot;next:Snapshot}>={},index=0){
 const blocks=new Map<string,{start:number;end:number;item:Assignment;animation:ReturnType<typeof compilePattern>}>()
 for(const item of items){
   valid(item.id)
   if(blocks.has(item.id)||Object.keys(item).some(k=>!['id','part','pattern','bindings','delay','after','stagger','trigger','policy'].includes(k)))throw Error('Invalid pattern instance '+item.id)
   if(item.policy&&!['interrupt','restart','reverse','finish'].includes(item.policy))throw Error('Invalid transition policy')
   const predecessor=item.after&&blocks.get(item.after)
   if(item.after&&!predecessor)throw Error('Missing predecessor '+item.after)
   const timing=(key?:string)=>key?duration(key,library.tokens??{}):0
   const start=(predecessor?predecessor.end:0)+timing(item.delay)+index*timing(item.stagger)
   const snap=snapshots[item.part]
   const animation=compilePattern(library,item.pattern,item.bindings,snap?.previous,snap?.next)
   const end=start+animation.length
   for(const block of blocks.values())if(block.item.part===item.part&&block.end>start&&end>block.start&&
     block.animation.properties.some(k=>animation.properties.includes(k)))throw Error('Overlapping motion ownership '+item.part)
   blocks.set(item.id,{item,animation,start,end})
 }
 return {blocks:[...blocks.values()],duration:Math.max(0,...[...blocks.values()].map(b=>b.end))}
}
export function triggered(trigger:Trigger,source:string,from:unknown,to:unknown){
 return trigger.source===source&&from!==to&&(trigger.from===undefined||trigger.from===from)&&(trigger.to===undefined||trigger.to===to)
}
export const motionSources=[...signals,'mount','open','visible','disabled','size','click']
export function checkTimeline(def:Definition,library:Library){
 const groups=new Map<string,Assignment[]>()
 const ids=new Set<string>()
 const snapshots:Parameters<typeof timeline>[2]={}
 for(const item of def.timeline??[]){
   if(ids.has(item.id))throw Error('Duplicate assignment '+item.id)
   ids.add(item.id)
   const part=def.parts.find(p=>p.id===item.part)
   if(!part)throw Error('Unknown motion target '+item.part)
   const {source,from,to}=item.trigger
   if(from!==undefined&&from===to||![...motionSources,...Object.keys(def.facets),...Object.keys(def.events),...def.slots.map(s=>'slot/'+s.id)].includes(source))throw Error('Invalid motion trigger '+source)
   if(Object.keys(item.trigger).some(k=>!['source','from','to'].includes(k))||
      [from,to].some(v=>v!==undefined&&(!['string','number','boolean'].includes(typeof v)||typeof v==='number'&&!Number.isFinite(v))))throw Error('Invalid transition')
   for(const group of groups.values()){
     const other=group[0].trigger
     if(other.source===source&&(other.from!==from||other.to!==to)&&
       (from===undefined||other.from===undefined||from===other.from)&&(to===undefined||other.to===undefined||to===other.to))throw Error('Ambiguous transition '+source)
   }
   const key=JSON.stringify([source,from,to])
   if(!groups.has(key))groups.set(key,[])
   groups.get(key)!.push(item)
   snapshots[item.part]={previous:{width:1,height:1},next:{width:1,height:1}}
   if(def.motion?.some(r=>!r.disabled&&(r.part??'root')===item.part&&r.when===source))throw Error('Conflict with historical feedback')
 }
 for(const group of groups.values())for(const block of timeline(library,group,snapshots).blocks){
   const part=def.parts.find(p=>p.id===block.item.part)!
   for(const key of block.animation.properties)if(Object.hasOwn(spatialChannels,key)){
     if(part.component!=='spatialLayer'||def.locks[part.id+'.'+key]||def.bindings[part.id+'.'+key])throw Error('Locked or unavailable spatial target '+part.id+'.'+key)
   }
   if(block.animation.properties.some(k=>k==='playbackProgress'||k==='playbackSpeed')&&!['icon','lottie'].includes(part.component))throw Error('Playback requires animated media')
   if(block.animation.properties.includes('cornerSmoothing')&&part.component!=='shape')throw Error('Smoothing needs Shape')
 }
}
export function motionDocument(product:Product){
 const library=motionLibrary(product)
 const assignments=Object.fromEntries(Object.values({...product.extends?.definitions,...product.definitions}).filter(d=>d.timeline?.length).map(d=>[d.id,d.timeline]))
 const spatial=Object.values({...product.extends?.definitions,...product.definitions}).some(d=>d.parts.some(p=>p.component==='spatialLayer'))
 if(!spatial&&!Object.keys(assignments).length&&!product.motionLibrary&&!product.extends?.motionLibrary)return
 return {...spatial&&{spatial:{...spatialContract,values:library.spatial}},patterns:{...primitives,...library.patterns},assignments,properties,signals:motionSources,easing:easingTokens(library.easings??{}),tokens:library.tokens}
}

/** Reconcile by exact segment identity. Never discard an authored stop. */
export function regroup(pattern:Pattern,source:string,property:Property,destination:string){
 const tracks=pattern.tracks!,track=tracks[source],group=tracks[destination]
 valid(destination)
 if(source===destination||!track?.frames)throw Error('Invalid grouping')
 if(group&&JSON.stringify([group.start,group.end,group.easing])!==JSON.stringify([track.start,track.end,track.easing]))throw Error('Align track timing first')
 const from=Object.values(track.frames)
 const target=group??{...track,frames:Object.fromEntries(Object.entries(track.frames).map(([id,f])=>[id,{...f,values:{}}]))}
 const pairs=Object.values(target.frames!).map(f=>[f,from.find(s=>s!.at===f!.at)] as const)
 if(from.length!==pairs.length||pairs.some(([f,s])=>!s||s.values?.[property]===undefined||JSON.stringify(f?.easing)!==JSON.stringify(s.easing)))throw Error('Align keyframes and easing first')
 for(const [f,s] of pairs){
   f!.values![property]=s!.values![property]
   delete s!.values![property]
 }
 tracks[destination]=target
 if(!Object.keys(from[0]!.values!).length)delete tracks[source]
}
