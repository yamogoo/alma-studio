<script setup lang="ts">
import {computed,ref,reactive} from 'vue';
import {signals,titles,targets,channels,type MotionRule,type Status,type Signal,type Target} from './rules';
import MotionValue from './MotionValue.vue';
import {wirePath} from '../product/contracts/wirePath';
const props=defineProps<{rules:MotionRule[];status:Status;selection:string;signal:Signal;durations:Record<string,number>}>();
const emit=defineEmits<{select:[id:string];change:[rule:MotionRule];preview:[rule?:MotionRule];add:[when:Signal,target?:Target];remove:[rule:MotionRule];pick:[target:Target]}>();
const zoom=ref(1);
const pos=reactive<Record<string,{x:number;y:number}>>({});
const states=computed(()=>signals.filter(s=>s===props.signal||props.rules.some(r=>r.when===s)));
const parts=Object.keys(targets) as Target[];
const point=(key:string,x:number,y:number)=>pos[key]??{x,y};
const source=(s:Signal)=>point(s,14,22+states.value.indexOf(s)*90);
const effect=(r:MotionRule)=>point(r.id,176,22+props.rules.indexOf(r)*116);
// A target has one readout per channel even when several states compete.
const outputs=computed(()=>parts.map(t=>[...new Set(props.rules.filter(r=>r.target===t).map(r=>r.channel))].map(channel=>{
 const winner=props.status.winners.find(r=>r.target===t&&r.channel===channel);
 return channels[channel]+(winner?' '+winner.value+' · '+titles[winner.when]:'');
})));
const part=(t:Target)=>point(t,405,22+outputs.value.slice(0,parts.indexOf(t)).reduce((y,rows)=>y+65+rows.length*17,0));
const at=(p:{x:number;y:number})=>({left:p.x+'px',top:p.y+'px'});
const active=(r:MotionRule)=>props.status.winners.some(w=>w.id===r.id);
const ms=(timing:MotionRule['enter'])=>timing.token?props.durations[timing.token]??'?':timing.durationMs;
const links=computed(()=>props.rules.map(rule=>{
 const a=source(rule.when),b=effect(rule),c=part(rule.target);
 return {rule,path:wirePath(a.x+121,a.y+26,b.x,b.y+28)+' '+wirePath(b.x+185,b.y+28,c.x,c.y+26)};
}));
let moving:{id:string;dx:number;dy:number}|undefined;
function grab(event:PointerEvent,id:string,p:{x:number;y:number}){
 (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
 moving={id,dx:event.clientX/zoom.value-p.x,dy:event.clientY/zoom.value-p.y};
}
function move(e:PointerEvent){
 if(moving)pos[moving.id]={x:Math.max(2,e.clientX/zoom.value-moving.dx),y:Math.max(2,e.clientY/zoom.value-moving.dy)};
}
const drag=ref<Signal|MotionRule>();
function connect(t?:Target){
 const value=drag.value;
 if(typeof value==='string')emit('add',value,t);
 else if(value&&t)emit('change',{...value,target:t});
 drag.value=undefined;
}
function start(e:DragEvent,item:Signal|MotionRule){
 drag.value=item;
 e.dataTransfer?.setData('text/plain',typeof item==='string'?item:item.id);
}
</script>
<template>
 <div class="map-tools m-row">
  <strong>Motion map</strong>
  <button aria-label="Zoom out" @click="zoom=Math.max(.5,zoom-.1)">−</button>{{Math.round(zoom*100)}}%
  <button aria-label="Zoom in" @click="zoom=Math.min(2,zoom+.1)">+</button>
  <button @click="zoom=1;Object.keys(pos).forEach(k=>delete pos[k])">Reset layout</button>
 </div>
 <div class="viewport" @dragover.prevent @drop.prevent="connect()" @dragend="drag=undefined">
  <div class="plane" :style="{zoom,height:Math.max(330,...parts.map((t,i)=>part(t).y+65+outputs[i].length*17),rules.length*116+30,...Object.values(pos).map(v=>v.y+116))+'px',width:Math.max(558,...Object.values(pos).map(v=>v.x+195))+'px'}"
    @pointermove="move" @pointerup="moving=undefined" @pointercancel="moving=undefined">
   <svg width="100%" height="100%" aria-hidden="true">
    <path v-for="{rule,path} in links" :key="rule.id" :d="path" :class="{on:active(rule),selected:selection===rule.id}" @click="emit('select',rule.id)"/>
   </svg>
   <div v-for="s in states" :key="s" class="node state" :style="at(source(s))" :class="{on:status.active.includes(s)}">
    <header @pointerdown="grab($event,s,source(s))">State</header>
    <button @click="emit('add',s)">{{titles[s]}}</button>
    <button class="port output" :aria-label="'Connect '+titles[s]" draggable="true" @dragstart="start($event,s)" @click="emit('add',s)">+</button>
   </div>
   <div v-for="r in rules" :key="r.id" class="node effect" :style="at(effect(r))" :data-motion-rule="r.id" :class="{on:active(r),selected:r.id===selection}" @click="emit('select',r.id)" @focusin="selection!==r.id&&emit('select',r.id)">
    <header @pointerdown="grab($event,r.id,effect(r))">Effect · {{channels[r.channel]}}</header>
    <i class="port input"/>
    <div class="m-row"><MotionValue :rule="r" @commit="emit('change',{...r,value:$event})" @preview="emit('preview',$event===undefined?undefined:{...r,value:$event})"/>
    <button :aria-label="r.disabled?'Enable':'Disable'" @click="emit('change',{...r,disabled:!r.disabled})">{{r.disabled?'Off':'On'}}</button></div>
    <button @click="emit('select',r.id)">{{ms(r.enter)}} / {{ms(r.exit)}} ms</button>
    <button aria-label="Delete connection" @click.stop="emit('remove',r)">×</button>
    <button class="port output" draggable="true" aria-label="Reconnect target" @click="emit('select',r.id)" @dragstart="start($event,r)">→</button>
   </div>
   <div v-for="t in parts" :key="t" class="node target" :style="at(part(t))" @dragover.prevent @drop.prevent.stop="connect(t)" :class="{on:status.winners.some(w=>w.target===t)}">
    <header @pointerdown="grab($event,t,part(t))">Target</header>
    <button v-if="rules.some(r=>r.target===t&&r.id===selection)" class="port input" draggable="true"
      :aria-label="'Reconnect '+targets[t]" @dragstart="start($event,rules.find(r=>r.id===selection)!)" @click="emit('select',selection)"/>
    <i v-else class="port input"/>
    <button @click="emit('pick',t)">{{targets[t]}}</button>
    <small v-for="line in outputs[parts.indexOf(t)]" :key="line">{{line}}</small>
   </div>
  </div>
 </div>
</template>
<style scoped>
.viewport{overflow:auto;flex:1;min-height:120px;background:radial-gradient(var(--workspace-border) 1px,transparent 1px) 0 0/14px 14px}
.plane{position:relative}
svg,.node{position:absolute}
path{stroke:var(--workspace-muted);stroke-width:1.6;fill:none;cursor:pointer}
path.selected,path.on{stroke:var(--focus);stroke-width:2.5}
.node{box-sizing:border-box;width:121px;border:1px solid var(--workspace-border);border-radius:10px;background:var(--workspace-bg);box-shadow:0 3px 8px #00000009}
.effect{width:185px}.target{width:142px}
.node.selected{border-color:var(--focus)}
.node.on{box-shadow:0 0 0 2px var(--focus)}
.node header{font-weight:600;cursor:grab;touch-action:none;border-bottom:1px solid var(--workspace-border);padding:5px 10px}
.node small{display:block;margin-left:9px;line-height:17px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.node .port{box-sizing:border-box;position:absolute;top:20px;border-radius:50%;border:1px solid var(--focus);padding:0;width:16px;height:16px;background:var(--workspace-bg);color:var(--focus);line-height:12px}
.node .output{right:-8px;cursor:crosshair}
.node .input{left:-6px;width:10px;height:10px;background:var(--focus)}
.node button.input{cursor:crosshair}
.map-tools{justify-content:flex-end}.map-tools strong{margin-right:auto}
</style>
