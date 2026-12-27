import {procedureCss,type Procedure,type Quality} from '@alma-tokens/tokens/procedural'
import {program} from './proceduralShader'
import type {useLightingScope,Light} from './lighting'

type Policy={quality:Quality;paused:boolean;frame:number;resolution:number}
type Status=(renderer:'webgl'|'css'|'standard',reason:string)=>void
type Entry={draw:(now:number)=>boolean;refresh:()=>void;visible:boolean}
const layers=new Set<Entry>()
const limits={low:[1,.65,2,24],medium:[4,1,4,30],high:[8,2,8,60]}
let pool:ReturnType<typeof createPool>|undefined
let scheduled=0,cost=0
function schedule(){
 if(scheduled||document.hidden||!layers.size)return
 scheduled=requestAnimationFrame(now=>{
   scheduled=0
   let again=false
   const start=performance.now()
   for(const layer of layers)if(layer.visible&&layer.draw(now))again=true
   cost=.85*cost+.15*(performance.now()-start)
   if(again)schedule()
 })
}
function refresh(){for(const entry of layers)entry.refresh()}
function createPool(){
 const target=document.createElement('canvas')
 const gl=target.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:false})
 if(!gl)return
 let shader=program(gl)
 const lost=(event:Event)=>{event.preventDefault();refresh()}
 const restore=()=>{shader=program(gl);refresh()}
 target.addEventListener('webglcontextlost',lost)
 target.addEventListener('webglcontextrestored',restore)
 return {
   draw(ctx:CanvasRenderingContext2D,p:Procedure,rect:DOMRect,radius:number,time:number,xy:number[],lights:Light[],detail:number){
     if(gl.isContextLost())return false
     const {width:w,height:h}=ctx.canvas
     if(target.width<w)target.width=w
     if(target.height<h)target.height=h
     shader.draw(p,rect,radius,time,xy,lights,detail,w,h)
     ctx.clearRect(0,0,w,h)
     ctx.drawImage(target,0,target.height-h,w,h,0,0,w,h)
     return true
   },
   destroy(){
     target.removeEventListener('webglcontextlost',lost)
     target.removeEventListener('webglcontextrestored',restore)
     shader.dispose()
     gl.getExtension('WEBGL_lose_context')?.loseContext()
   }
 }
}
export function mountProcedure(host:HTMLElement,scope:ReturnType<typeof useLightingScope>,status:Status){
 const canvas=document.createElement('canvas')
 const ctx=canvas.getContext('2d')!
 canvas.style.cssText='display:block;width:100%;height:100%'
 const parent=host.parentElement!
 let p:Procedure,policy:Policy,rect:DOMRect|undefined,dirty=true,last=0,time=0,frame=0
 let previous:Light[]=[],settling=false
 const pointer=[.5,.5],goal=[.5,.5]
 const motion=window.matchMedia('(prefers-reduced-motion: reduce)')
 const update=()=>{dirty=true;schedule()}
 function refreshBounds(){rect=undefined;last=0;update()}
 function move(e:PointerEvent){
   if(!p||p.playback!=='interactive'||motion.matches||!rect)return
   goal[0]=(e.clientX-rect.left)/rect.width;goal[1]=(e.clientY-rect.top)/rect.height
   if(e.type==='pointerleave')goal[0]=goal[1]=.5
   update()
 }
 function lite(reason:string,lights:Light[]){
   canvas.remove()
   const v=p.values
   const glass=p.algorithm==='reactiveGlass'
   const layers=glass?lights.filter(l=>l.channels?.scattering!==false).map(l=>
     'radial-gradient(circle '+l.radius+'px at '+(l.x-rect!.left)+'px '+(l.y-rect!.top)+'px,color-mix(in srgb,'+l.color+' '+Math.min(100,100*l.intensity*v.scattering)+'%,transparent),transparent)'):[]
   host.style.backgroundImage=[...layers,glass?'linear-gradient('+p.colors[0]+'44,transparent)':'linear-gradient(120deg,'+p.colors.join(',')+')'].join(',')
   if(glass&&lights[0]){
     const l=lights[0]
     host.style.boxShadow='inset '+Math.sign(l.x-rect!.left-rect!.width/2)*-v.bevelWidth+'px '+Math.sign(l.y-rect!.top-rect!.height/2)*-v.bevelWidth+'px '+v.thickness+'px '+l.color
   }
   status('css',reason)
 }
 const entry:Entry={visible:false,refresh:refreshBounds,draw(now){
   if(!p||document.hidden)return false
   rect??=host.getBoundingClientRect()
   if(!rect.width||!rect.height||host.checkVisibility?.({visibilityProperty:true,opacityProperty:true})===false){last=0;return false}
   const glass=p.algorithm==='reactiveGlass',v=p.values
   const animate=p.playback==='animated'&&!policy.paused&&!p.paused&&!motion.matches&&v.speed>0
   const tracking=p.playback==='interactive'&&!motion.matches&&!policy.paused&&!p.paused
   const quality=policy.quality==='auto'?layers.size>24||cost>24?'low':layers.size>5||cost>12?'medium':'high':policy.quality
   const [limit,dpr,detail,fps]=limits[quality]
   if(!dirty&&!animate&&!settling)return false
   if(!dirty&&now-last<1000/fps-1)return true
   if(animate&&last)time+=(now-last)*.0001*v.speed*(v.reverse?-1:1)
   last=now;dirty=false
   const sources=glass&&v.lighting?scope?.near(rect,limit)??[]:[]
   settling=false
   const lights=sources.map((source,i)=>{
     const from=previous[i]
     if(!from||motion.matches||policy.paused||p.paused||from.color!==source.color||!v.smoothing)return source
     const dx=from.x-source.x,dy=from.y-source.y
     if(Math.hypot(dx,dy)<.25)return source
     settling=true
     return {...source,x:source.x+dx*v.smoothing,y:source.y+dy*v.smoothing}
   })
   previous=lights
   const trackingInput=tracking&&goal.some((g,i)=>Math.abs(g-pointer[i])>.001)
   if(tracking)goal.forEach((g,i)=>pointer[i]+=(g-pointer[i])*(1-v.pointerSmoothing))
   const xy=pointer.map(x=>.5+(x-.5)*v.influence)
   const css=procedureCss(p)
   host.style.removeProperty('background-image')
   host.style.removeProperty('box-shadow')
   host.style.backdropFilter=glass?'blur(var(--material-blur))':''
   if(css){canvas.remove();host.style.backgroundImage=css;status('css','');return false}
   if(glass&&quality==='low'){lite('lighting-lite',lights);return settling}
   try{
     pool??=createPool()
     if(!pool){lite('webgl-unavailable',lights);return false}
     const scale=Math.min(dpr,window.devicePixelRatio||1,2048/Math.max(rect.width,rect.height),
       Math.sqrt(8388608/(layers.size*rect.width*rect.height)))*Math.min(1,policy.resolution)
     const w=Math.max(1,Math.round(rect.width*scale)),h=Math.max(1,Math.round(rect.height*scale))
     if(canvas.width!==w)canvas.width=w
     if(canvas.height!==h)canvas.height=h
     if(!canvas.isConnected)host.append(canvas)
     const radius=Math.min(rect.height/2,rect.width/2,parseFloat(getComputedStyle(host).borderTopLeftRadius)||0)
     if(!pool.draw(ctx,p,rect,radius,v.phase+time+(tracking?(xy[0]-.5)*.32+(xy[1]-.5)*.16:0),xy,lights,detail)){
       lite('webgl-context-lost',lights);return false
     }
     status('webgl','')
   }catch(error){lite('material-renderer: '+String(error),lights);return false}
   settling||=trackingInput
   return animate||settling
 }}
 const visibility=new IntersectionObserver(entries=>{
   entry.visible=entries.some(e=>e.isIntersecting)
   refreshBounds()
 })
 const resize=new ResizeObserver(refreshBounds)
 const unsubscribe=scope?.subscribe(()=>{if(p?.algorithm==='reactiveGlass')update()})
 const changes=new MutationObserver(refreshBounds)
 for(let node:HTMLElement|null=parent;node;node=node.parentElement)
   changes.observe(node,{attributes:true,attributeFilter:['hidden','style','class']})
 visibility.observe(host);resize.observe(host)
 parent.addEventListener('pointermove',move)
 parent.addEventListener('pointerleave',move)
 document.addEventListener('visibilitychange',refreshBounds)
 window.addEventListener('scroll',refreshBounds,true)
 motion.addEventListener('change',refreshBounds)
 layers.add(entry)
 return {
   set(next:Procedure,options:Policy){
     if(p?.algorithm!==next.algorithm||frame!==options.frame||next.playback==='static')time=0
     if(options.paused!==policy?.paused||next.paused!==p?.paused)last=0
     p=next;policy=options;frame=options.frame;update()
   },
   destroy(){
     layers.delete(entry);unsubscribe?.();changes.disconnect();visibility.disconnect();resize.disconnect()
     parent.removeEventListener('pointermove',move);parent.removeEventListener('pointerleave',move)
     window.removeEventListener('scroll',refreshBounds,true)
     document.removeEventListener('visibilitychange',refreshBounds)
     motion.removeEventListener('change',refreshBounds)
     canvas.remove()
     for(const field of ['background-image','box-shadow','backdrop-filter'])host.style.removeProperty(field)
     if(!layers.size){
       cancelAnimationFrame(scheduled);scheduled=0;pool?.destroy();pool=undefined;cost=0
     }
   }
 }
}
