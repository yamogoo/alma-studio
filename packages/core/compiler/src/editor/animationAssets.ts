import {strToU8,unzipSync,zipSync} from 'fflate'
import type {FileMetadata} from './assetPacks'

export type Segment={marker:string}|{start:number;end:number}
export type AnimationAsset=FileMetadata&{name:string;format:'lottie-json'|'dotlottie';data:string;version:1}
export interface Playback {animation?:string;segment?:Segment;theme?:string;speed?:number;fallback?:number}
const max=4*1024*1024
const decoder=new TextDecoder('utf-8',{fatal:true})
function read(bytes:Uint8Array){
 let count=0
 const json=JSON.parse(decoder.decode(bytes))
 function visit(value:unknown,depth:number){
   if(++count>250000||depth>64)throw Error('Animation complexity limit')
   if(typeof value==='string'&&/(?:https?:|javascript:|file:|data:|<script|<svg|^\/\/)/i.test(value))throw Error('External animation content')
   if(value&&typeof value==='object')for(const [key,v] of Object.entries(value)){
     if(key==='x'&&typeof v==='string'||['__proto__','constructor','prototype','expression','script','scripts','fonts','chars','href'].includes(key))throw Error('Unsupported animation feature '+key)
     visit(v,depth+1)
   }
 }
 visit(json,0)
 return json
}
function descriptor(id:string,json:ReturnType<typeof read>){
 const {w,h,fr,ip,op,layers,markers=[],assets=[],slots={}}=json
 if(![w,h,fr,ip,op].every(Number.isFinite)||w<=0||h<=0||w>4096||h>4096||fr<=0||fr>240||op-ip<1||op-ip>100000||
   !Array.isArray(layers)||!Array.isArray(markers)||!Array.isArray(assets)||assets.some(a=>a.p||a.u||a.e||!Array.isArray(a.layers))||
   [...layers,...assets.flatMap(a=>a.layers)].some(l=>![0,1,3,4].includes(l.ty)))throw Error('Invalid or unsupported vector animation')
 const refs=new Map<string,string[]>()
 for(const a of assets){
   if(typeof a.id!=='string'||refs.has(a.id))throw Error('Invalid animation dependency')
   refs.set(a.id,a.layers.filter((l:{ty:number})=>l.ty===0).map((l:{refId:string})=>l.refId))
 }
 const seen=new Set<string>()
 function visit(ref:string,stack:string[]){
   if(!refs.has(ref)||stack.includes(ref)||stack.length>32)throw Error('Invalid animation dependency')
   if(seen.has(ref))return
   for(const child of refs.get(ref)!)visit(child,[...stack,ref])
   seen.add(ref)
 }
 for(const ref of refs.keys())visit(ref,[])
 for(const l of layers)if(l.ty===0)visit(l.refId,[])
 const frames=Math.ceil(op-ip),ranges:Record<string,[number,number]>={}
 for(const {cm,tm,dr} of markers){
   if(typeof cm!=='string'||!cm||cm in ranges||![tm,dr].every(Number.isFinite)||tm<ip||dr<0||tm+dr>op||tm>=op)throw Error('Invalid animation marker')
   ranges[cm]=[tm-ip,Math.min(frames-1,tm-ip+Math.max(1,dr)-1)]
 }
 const colors=Object.keys(slots).filter(key=>Array.isArray(slots[key]?.p?.k)&&[3,4].includes(slots[key].p.k.length)&&slots[key].p.k.every(Number.isFinite))
 return {id,name:typeof json.nm==='string'?json.nm:id,width:w as number,height:h as number,frameRate:fr as number,frames,duration:(op-ip)/fr,markers:ranges,colors,dependencies:[...refs.keys()]}
}
function parse(bytes:Uint8Array,archive:boolean){
 if(!bytes.length||bytes.length>max)throw Error('Animation size limit 4 MiB')
 if(!archive){
   const data=decoder.decode(bytes)
   return {data,animations:[descriptor('default',read(bytes))],themes:[] as string[]}
 }
 let size=0
 const paths=new Set<string>()
 const files=unzipSync(bytes,{filter:f=>{
   if(!/^(manifest\.json|(?:a|t|animations|themes)\/[a-zA-Z0-9_-]+\.json)$/.test(f.name)||paths.has(f.name)||paths.size>=48||
     (size+=f.originalSize)>8*1024*1024||!f.originalSize||f.originalSize>max||f.originalSize>Math.max(1024,f.size*200))throw Error('Unsafe animation archive')
   paths.add(f.name)
   return true
 }})
 if(!files['manifest.json'])throw Error('Missing dotLottie manifest')
 const manifest=read(files['manifest.json'])
 const used=new Set(['manifest.json'])
 function load(id:string,group:string){
   if(typeof id!=='string'||!/^[\w-]+$/.test(id))throw Error('Invalid animation ID')
   const path=[group,group[0]].map(k=>k+'/'+id+'.json').find(k=>Object.hasOwn(files,k))
   if(!path||used.has(path))throw Error('Missing or duplicate archive member '+id)
   used.add(path)
   return read(files[path])
 }
 if(!Array.isArray(manifest.animations)||!manifest.animations.length||manifest.stateMachines?.length)throw Error('Unsupported dotLottie manifest')
 const animations=manifest.animations.map(({id}:{id:string})=>descriptor(id,load(id,'animations'))) as ReturnType<typeof descriptor>[]
 const themes=(manifest.themes??[]).map(({id}:{id:string})=>{load(id,'themes');return id}) as string[]
 if(used.size!==paths.size)throw Error('Unlisted archive member')
 // Repackage only validated members so the player sees exactly what was inspected.
 return {animations,themes,data:zipSync(files,{level:0})}
}
function encode(bytes:Uint8Array){
 let s=''
 for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192))
 return btoa(s)
}
export function importAnimation(name:string,bytes:Uint8Array):AnimationAsset{
 if(!/\.(json|lottie)$/i.test(name))throw Error('Expected .json or .lottie')
 const archive=/\.lottie$/i.test(name)
 const {data}=parse(bytes,archive)
 return {name,folder:'animations',version:1,format:archive?'dotlottie':'lottie-json',data:archive?encode(bytes):data as string}
}
const cache=new WeakMap<AnimationAsset,{source:string;format:string;result:ReturnType<typeof parse>}>()
export function inspectAnimation(asset:AnimationAsset){
 if(asset.version!==1||!['dotlottie','lottie-json'].includes(asset.format)||typeof asset.data!=='string'||asset.data.length>max*1.4)throw Error('Invalid animation asset')
 const entry=cache.get(asset)
 if(entry?.source===asset.data&&entry.format===asset.format)return entry.result
 const archive=asset.format==='dotlottie'
 const result=parse(archive?Uint8Array.from(atob(asset.data),c=>c.charCodeAt(0)):strToU8(asset.data),archive)
 cache.set(asset,{source:asset.data,format:asset.format,result})
 return result
}
export function playbackRange(asset:AnimationAsset,props:Playback){
 const {animations,themes}=inspectAnimation(asset)
 const clip=props.animation?animations.find(a=>a.id===props.animation):animations[0]
 if(!clip||props.theme&&!themes.includes(props.theme))throw Error('Missing animation or theme')
 const segment=props.segment
 const range=segment?'marker' in segment?clip.markers[segment.marker]:[segment.start,segment.end]:[0,clip.frames-1]
 if(!Array.isArray(range)||!range.every(Number.isFinite)||range[0]<0||range[1]<range[0]||range[1]>=clip.frames||
   props.speed!==undefined&&(!Number.isFinite(props.speed)||props.speed<=0||props.speed>16)||
   props.fallback!==undefined&&(!Number.isInteger(props.fallback)||props.fallback<0||props.fallback>=clip.frames))throw Error('Invalid segment, marker, fallback or speed')
 const [start,end]=range
 return {clip,start,end,frame:(progress:number)=>start+(end-start)*Math.max(0,Math.min(1,progress))}
}
