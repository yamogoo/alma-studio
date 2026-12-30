<script setup lang="ts">
import {computed,inject,ref,onMounted,onBeforeUnmount,watch} from 'vue'
import {useAlmaTheme} from '../../composables/useAlmaTheme'
import {playbackRange,type AnimationAsset,type Segment} from '@alma-tokens/compiler/editor/animationAssets'
import type {createPlayer} from '../../composables/vectorPlayer'
declare const __ALMA_LOTTIE__:boolean
const props=withDefaults(defineProps<{
 source:string
 animation?:string
 label?:string
 autoplay?:boolean
 loop?:boolean
 speed?:number
 direction?:'forward'|'reverse'
 fit?:'contain'|'cover'|'fill'
 alignment?:'start'|'center'|'end'
 segment?:Segment
 theme?:string
 fallback?:number
 colors?:Record<string,string>
 controlled?:boolean
}>(),{direction:'forward',speed:1,fit:'contain',alignment:'center'})
const emit=defineEmits<{ready:[];complete:[];loopComplete:[];error:[message:string]}>()
const lookup=inject<(ref:string)=>AnimationAsset|undefined>('alma:animation',()=>undefined)
const {mode,theme:themeContext}=useAlmaTheme()
const asset=computed(()=>lookup(props.source))
const canvas=ref<HTMLCanvasElement>()
const report=inject<((progress:number)=>void)|undefined>('alma:previewProgress',undefined)
const visible=ref(false),failure=ref(''),ready=ref(false)
const load=typeof __ALMA_LOTTIE__==='undefined'||__ALMA_LOTTIE__?()=>import('../../composables/vectorPlayer'):undefined
let player:ReturnType<typeof createPlayer>|undefined,request=0,requested=false,observer:IntersectionObserver|undefined
let media:MediaQueryList|undefined,progress:number|undefined
function fail(e:unknown){
 failure.value=String(e);emit('error',failure.value);player?.pause()
 if(ready.value)player?.setFrame(props.fallback??0)
}
function range(){return playbackRange(asset.value!,props)}
function sync(){
 if(!ready.value||!player)return
 if(failure.value||!visible.value||document.hidden||media?.matches||props.controlled||!requested)player.pause()
 else player.play()
}
function play(){if(props.controlled)return fail('Motion owns playback');requested=true;sync()}
function pause(){requested=false;player?.pause()}
function seek(p:number){
 if(!Number.isFinite(p))return fail('Invalid progress')
 if(media?.matches)return
 progress=p
 if(player&&ready.value)try{player.setFrame(range().frame(p))}catch(e){fail(e)}
}
function stop(){pause();seek(props.direction==='reverse'?1:0)}
function restart(){stop();play()}
defineExpose({play,pause,stop,restart,seek})
function configure(){
 if(!player||!ready.value)return
 try{
  const {clip,start,end}=range()
  const align={start:0,center:.5,end:1}[props.alignment]
  const position=player.currentFrame
  player.setLayout({fit:props.fit,align:[align,align]})
  player.setMode(props.direction)
  player.setSpeed(props.speed)
  player.setLoop(props.loop&&!media?.matches)
  if(end>start)player.setSegment(start,end)
  else player.resetSegment()
  player.resetSlots()
  if(props.theme){if(!player.setTheme(props.theme))throw Error('Unsupported animation theme')}
  else player.resetTheme()
  for(const [slot,variable] of Object.entries(props.colors??{})){
    if(!clip.colors.includes(slot)||!/^--[\w-]+$/.test(variable))throw Error('Unsupported color slot '+slot)
    const css=getComputedStyle(canvas.value!).getPropertyValue(variable).trim()
    if(!CSS.supports('color',css))throw Error('Unresolved color token '+variable)
    const pixel=document.createElement('canvas').getContext('2d')!
    pixel.fillStyle=css;pixel.fillRect(0,0,1,1)
    const [r,g,b]=pixel.getImageData(0,0,1,1).data
    if(!player.setColorSlot(slot,[r/255,g/255,b/255]))throw Error('Unsupported slot '+slot)
  }
  failure.value=''
  if(media?.matches)player.setFrame(props.fallback??(props.label?end:start))
  else if(progress!==undefined){seek(progress);progress=undefined}
  else player.setFrame(Math.max(start,Math.min(end,position)))
  sync()
 }catch(e){fail(e)}
}
function dispose(){request++;ready.value=false;player?.destroy();player=undefined}
async function init(){
 if(!visible.value||!canvas.value||player)return
 const id=++request
 try{
   if(!asset.value)throw Error('Missing animation '+props.source)
   range()
   if(!load)throw Error('Animation adapter unavailable')
   const {createPlayer}=await load()
   if(id!==request||!canvas.value||!visible.value)return
   const current=player=createPlayer(canvas.value,asset.value,props.animation)
   current.addEventListener('load',()=>{
    if(id!==request)return
    ready.value=true
    progress??=props.direction==='reverse'?1:0
    configure()
    if(!failure.value)emit('ready')
   })
   for(const event of ['loadError','renderError'] as const)current.addEventListener(event,()=>{if(id===request)fail('Animation '+event)})
   if(report){
     let last=0
     current.addEventListener('frame',()=>{
       if(id!==request||!ready.value||failure.value||performance.now()-last<80)return
       last=performance.now()
       const {start,end}=range()
       report(Math.max(0,Math.min(1,(current.currentFrame-start)/Math.max(1,end-start))))
     })
   }
   current.addEventListener('complete',()=>{if(id===request){requested=false;emit('complete')}})
   current.addEventListener('loop',()=>{if(id===request)emit('loopComplete')})
 }catch(e){if(id===request)fail(e)}
}
function motion(){
 const el=canvas.value
 if(!el)return
 const host=el.closest<HTMLElement>('[data-motion-part]')??el
 const p=host.style.getPropertyValue('--motion-progress')
 const speed=host.style.getPropertyValue('--motion-playback-speed')
 if(p&&props.controlled)seek(Number(p))
 if(speed&&Number(speed)>0)player?.setSpeed(Number(speed))
}
let styles:MutationObserver|undefined
watch([mode,themeContext],()=>{if(props.colors)configure()},{flush:'post'})
watch([asset,()=>props.animation],()=>{dispose();progress=undefined;requested=props.autoplay;failure.value='';void init()})
watch(()=>props.autoplay,value=>{requested=value;sync()})
watch(()=>[props.segment,props.fallback,props.speed,props.fit,props.alignment,props.direction,props.theme,props.loop,props.colors,props.controlled],configure,{deep:true})
onMounted(()=>{
 requested=props.autoplay
 media=matchMedia('(prefers-reduced-motion: reduce)')
 media.addEventListener('change',configure)
 document.addEventListener('visibilitychange',sync)
 observer=new IntersectionObserver(([entry])=>{
   visible.value=entry.isIntersecting
   if(player)sync()
   else void init()
 })
 observer.observe(canvas.value!)
 styles=new MutationObserver(motion)
 styles.observe(canvas.value!.closest('[data-motion-part]')??canvas.value!,{attributes:true,attributeFilter:['style']})
 motion()
})
onBeforeUnmount(()=>{
 observer?.disconnect();styles?.disconnect();dispose()
 media?.removeEventListener('change',configure)
 document.removeEventListener('visibilitychange',sync)
})
</script>
<template>
 <canvas ref="canvas" :aria-label="label" :aria-hidden="label?undefined:true" :role="label?'img':undefined" :data-ready="ready" :data-error="failure||undefined" class="animation-canvas">{{label}}</canvas>
</template>
<style scoped>
.animation-canvas{display:block;inline-size:100%;block-size:100%;min-inline-size:0;min-block-size:0}
</style>
