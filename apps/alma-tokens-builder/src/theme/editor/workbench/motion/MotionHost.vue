<script lang="ts">
import {defineComponent,h,ref,provide,watch,onMounted,onBeforeUnmount,type PropType,type Slots} from 'vue';
import {useMotionEnabled} from '@alma-tokens/ds-vue';
import {channels, neutral, targets, transition, winners, type MotionRule, type Durations, type Playback, type Signal, type Status, type Target} from './rules';
import type { Values } from '../product/contracts/model';

export default defineComponent({
 props:{
  rules:{type:Array as PropType<MotionRule[]>,required:true},
  values:{type:Object as PropType<Values>,required:true},
  durations:Object as PropType<Durations>,
  play:Object as PropType<Playback>,
  path:String,
 },
 emits:['status','pick'],
 setup(props,{slots,emit}){
  const visual=ref<HTMLElement>();
  const state=ref<string>();
  const enabled=useMotionEnabled();
  const controller=new AbortController();
  const media=window.matchMedia('(prefers-reduced-motion: reduce)');
  let hover=false, focus=false, key=false, pointer:number|undefined;
  let previous=new Map<string,MotionRule>();
  const tracks=new Map<string,{el:HTMLElement;animation?:Animation;property:string}>();
  let first=true, observer:MutationObserver|undefined;
  const root=()=>visual.value?.parentElement;
  function parts(){
   const el=visual.value!;
   const slot=(side:string)=>el.querySelector<HTMLElement>(':scope > [data-slot="'+side+'"]');
   const label=el.querySelector<HTMLElement>(':scope > [class*="-button__label"]');
   return {visual:el,leading:slot('leading')??(root()?.hasAttribute('data-icon-button-size')?label:null),trailing:slot('trailing'),label};
  }
  function releaseOrigin(el:HTMLElement){
   if(![...tracks.values()].some(t=>t.el===el&&t.property.endsWith('-opacity')))el.removeAttribute('data-motion-opacity');
   for(const track of tracks.values())if(track.el===el && /-(scale|rotate)$/.test(track.property))return;
   el.style.removeProperty('transform-origin');
  }
  function reset(){
   for(const track of tracks.values()){track.animation?.cancel();track.el.style.removeProperty(track.property)}
   tracks.clear();previous.clear();
  }
  function update(){
   const hit=root();
   if(!hit)return;
   const pinned=props.play?.pin;
   const disabled=hit.matches(':disabled,[aria-disabled=true]')||pinned==='disabled';
   if(disabled){pointer=undefined;key=hover=focus=false}
   const active:Signal[]=[];
   if(!disabled){
    if(pointer!==undefined||key||pinned==='pressed')active.push('pressed');
    if(focus||pinned==='focused')active.push('focused');
    if(hover||pinned==='hover')active.push('hover');
    if(props.values.state==='selected'||pinned==='selected')active.push('selected');
    if(props.values.pressed===true||pinned==='toggled')active.push('toggled');
   }
   state.value=disabled?'disabled':active[0]==='toggled'?'selected':active[0]??'default';
   const reduced=!enabled.value||media.matches||!!props.play?.reduced||!!hit.closest('[data-motion="reduced"]');
   const next=winners(enabled.value?props.rules:[],active,props.values,reduced);
   const elements=parts();
   for(const [id,el] of Object.entries(elements))if(el){
    el.dataset.motionPart=id;
    el.toggleAttribute('data-motion-highlight',props.play?.highlight===id);
   }
   const changes:string[]=[];
   for(const id of new Set([...previous.keys(),...next.keys(),...tracks.keys()])){
    const before=previous.get(id), after=next.get(id);
    const rule=after??before;
    const track=tracks.get(id);
    const immediate=!enabled.value||disabled||reduced&&rule?.channel!=='opacity';
    if(!rule){
     if(immediate&&track){track.animation?.cancel();track.el.style.removeProperty(track.property);tracks.delete(id);releaseOrigin(track.el)}
     continue;
    }
    const el=elements[rule.target];
    if(!el){
     track?.animation?.cancel();tracks.delete(id);
     if(track){track.el.style.removeProperty(track.property);releaseOrigin(track.el)}
     continue;
    }
    if(after&&(rule.channel==='scale'||rule.channel==='rotate'))el.style.transformOrigin=rule.origin;
    const to=after?.value??neutral(rule.channel);
    if(!immediate&&track?.el===el&&before?.id===after?.id&&before?.value===to)continue;
    const property='--alma-motion-'+rule.channel;
    const from=getComputedStyle(el).getPropertyValue(property).trim()||String(neutral(rule.channel));
    track?.animation?.cancel();
    const timing=transition(before,after,active);
    const ms=timing?.token?props.durations?.[timing.token]:timing?.durationMs;
    const duration=(immediate||first?0:ms??0)*(props.play?.slow?4:1);
    const current:{el:HTMLElement;animation?:Animation;property:string}={el,property};
    tracks.set(id,current);
    if(rule.channel==='opacity')el.setAttribute('data-motion-opacity','');
    if(after)el.style.setProperty(property,String(to)); else el.style.removeProperty(property);
    if(duration&&Number(from)!==to&&typeof el.animate==='function'){
     current.animation=el.animate([{[property]:from},{[property]:String(to)}],{duration,easing:timing!.easing});
     current.animation.onfinish=()=>{if(!after&&tracks.get(id)===current){tracks.delete(id);releaseOrigin(el)}};
    }else if(!after){tracks.delete(id);releaseOrigin(el)}
    changes.push([targets[rule.target],channels[rule.channel],Number(from).toFixed(2)+' → '+to,rule.when,duration+' ms'].join(' · '));
   }
   first=false;
   previous=next;
   for(const [key,rule] of next)if(!elements[rule.target])next.delete(key);
   if(props.play)emit('status',{active,reduced,winners:[...next.values()],changes} satisfies Status);
  }
  function clear(){key=focus=hover=false;pointer=undefined;update()}
  onMounted(()=>{
   const hit=root()!;
   const options={signal:controller.signal};
   function release(e:PointerEvent){
    if(e.pointerId!==pointer)return;
    pointer=undefined;
    const r=hit.getBoundingClientRect();
    hover=e.type==='pointerup'&&e.pointerType!=='touch'&&e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;
    update();
   }
   hit.addEventListener('pointerenter',()=>{hover=true;update()},options);
   hit.addEventListener('pointerleave',()=>{hover=false;update()},options);
   hit.addEventListener('pointerdown',e=>{
    if(e.button!==0||e.isPrimary===false)return;
    focus=false;pointer=e.pointerId;update();
   },options);
   window.addEventListener('pointerup',release,{...options,capture:true});
   window.addEventListener('pointercancel',release,{...options,capture:true});
   hit.addEventListener('lostpointercapture',release,options);
   hit.addEventListener('focus',()=>{focus=hit.matches(':focus-visible');update()},options);
   hit.addEventListener('blur',clear,options);
   window.addEventListener('blur',clear,options);
   hit.addEventListener('keydown',e=>{if(e.key===' '){key=true;update()}},options);
   hit.addEventListener('keyup',e=>{if(e.key===' '){key=false;update()}},options);
   media.addEventListener('change',update,options);
   observer=new MutationObserver(update);
   observer.observe(hit,{attributes:true,attributeFilter:['disabled','aria-disabled','data-motion'],childList:true,subtree:true});
   for(let el=hit.parentElement;el;el=el.parentElement)observer.observe(el,{attributes:true,attributeFilter:['data-motion']});
   update();
  });
  watch(()=>JSON.stringify([enabled.value,props.play,props.rules,props.values,props.durations]),update,{flush:'post'});
  onBeforeUnmount(()=>{controller.abort();observer?.disconnect();reset()});
  provide('alma:button-visual',(attrs:Record<string,unknown>,children:Slots)=>{
   const signal=props.values.state && props.values.state!=='default' && !props.play?.pin?props.values.state:state.value;
   return h('span',{...attrs,ref:visual,'data-motion-visual':props.path,'data-static-state':true,
    'data-button-state':signal,'data-state':signal,'data-picking':props.play?.pick||undefined,
    onClick:props.play?.pick?(e:MouseEvent)=>{
     const match=(e.target as Element).closest<HTMLElement>('[data-motion-part]');
     emit('pick',(match?.dataset.motionPart??'visual') as Target);
    }:undefined},children.default?.());
  });
  return ()=>slots.default?.();
 }
});
</script>

<style>
@property --alma-motion-scale {syntax:"<number>";inherits:false;initial-value:1}
@property --alma-motion-x {syntax:"<number>";inherits:false;initial-value:0}
@property --alma-motion-y {syntax:"<number>";inherits:false;initial-value:0}
@property --alma-motion-rotate {syntax:"<number>";inherits:false;initial-value:0}
@property --alma-motion-opacity {syntax:"<number>";inherits:false;initial-value:1}
[data-motion-hit] {
 padding:0 !important;background:none !important;box-shadow:none !important;
 border-color:transparent !important;overflow:visible !important;backdrop-filter:none !important;
}
[data-motion-hit] > [data-motion-visual] {
 flex:1 1 auto; min-width:0; border-radius:inherit; pointer-events:none;
 outline:none!important;
}
[data-motion-hit] > [data-motion-visual][data-picking] {pointer-events:auto;cursor:crosshair}
[data-motion-part] {
 scale:var(--alma-motion-scale);
 translate:calc(var(--alma-motion-x)*1px) calc(var(--alma-motion-y)*1px);
 rotate:calc(var(--alma-motion-rotate)*1deg);
}
[data-motion-opacity] {filter:opacity(var(--alma-motion-opacity))}
[data-motion-hit] [data-motion-highlight][data-motion-part] {outline:1px dashed var(--workspace-text)!important;outline-offset:2px}
</style>
