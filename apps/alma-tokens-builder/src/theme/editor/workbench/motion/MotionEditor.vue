<script setup lang="ts">
import {computed,ref,onBeforeUnmount,watch,type CSSProperties} from 'vue';
import {Button,SegmentedControl} from '@alma-tokens/ds-vue';
import {copy,mergeLayer,type Product,type Context} from '../product/contracts/model';
import {resolve} from '../product/contracts/resolve';
import {exportComposition} from '../product/contracts/scopeDelivery';
import {useScopeColors} from '../../useScopeColors';
import {useThemeBuilderStore} from '../../store';
import type {BrandItem} from '../product/brand';
import type {SpecimenContent} from '../specifications';
import CompositionPreview from '../product/CompositionPreview.vue';
import {vLayerSource} from '../componentLayers';
import MotionValue from './MotionValue.vue';
import MotionTiming from './MotionTiming.vue';
import MotionGraph from './MotionGraph.vue';
import {motionSample} from './specimen';
import {channels,checkRules,durationTokens,effective,feedback,initial,signals,targets,titles, type MotionRule,type Signal,type Status,type Target,type Channel} from './rules';

const props=defineProps<{product:Product;context:Context;id:string;item:BrandItem;variant:Record<string,string>;content:SpecimenContent;zoom:number;bg:CSSProperties;plane:string;density:string;platform:string;sheet:string;editState?:boolean}>();
const emit=defineEmits<{save:[product:Product];stage:[element?:HTMLElement]}>();
const store=useThemeBuilderStore();
const {data,busy,error:scopeError}=useScopeColors(true);
const durations=computed(()=>durationTokens(store.generated.foundations));
const definitions=computed(()=>mergeLayer(props.product).definitions);
const owner=ref(props.id);
const def=computed(()=>definitions.value[owner.value]??definitions.value[props.id]);
const derived=computed(()=>Object.values(definitions.value).filter(d=>d.inheritedApi===props.id));
const rules=computed(()=>effective(definitions.value,def.value));
const source=computed(()=>def.value.inheritedApi?definitions.value[def.value.inheritedApi]:undefined);
const inheritors=computed(()=>derived.value.filter(d=>!d.motion?.some(r=>r.id===current.value?.id)));
const inherited=(id:string)=>source.value?.motion?.some(r=>r.id===id);
const local=(id:string)=>def.value.motion?.some(r=>r.id===id);
const sample=computed(()=>motionSample(props.product,def.value.id,props.context,props.item,props.variant,props.content));
const tree=computed(()=>resolve(sample.value,props.context,def.value.id));
const stage=ref<HTMLElement>();
watch(stage,v=>emit('stage',v),{flush:'post'});
const mode=ref('rules');
const expanded=ref(false);
const height=ref(420);
const suggested=signals.find(s=>s===props.variant.State)??'pressed';
const selected=ref(rules.value.find(r=>r.when===suggested)?.id??rules.value[0]?.id??'');
const creating=ref<MotionRule>();
const draft=ref<MotionRule>();
const current=computed(()=>creating.value??rules.value.find(r=>r.id===selected.value)??rules.value[0]);
const message=ref('');
const pin=ref<Signal|'disabled'|''>('');
const playing=ref<Signal>();
const slow=ref(false),reduced=ref(false),pick=ref(false),highlight=ref<Target>();
const status=ref<Status>({active:[],winners:[],changes:[],reduced:false});
const last=ref<string[]>([]);
const playback=computed(()=>({pin:playing.value||pin.value||draft.value?.when,slow:slow.value,reduced:reduced.value,pick:pick.value,highlight:highlight.value}));
const problem=computed(()=>checkRules(rules.value,durations.value));
const liveDefs=computed(()=>{
 const defs=mergeLayer(sample.value).definitions;
 const r=draft.value;
 if(!r)return defs;
 const d=defs[def.value.id];
 return {...defs,[d.id]:{...d,motion:[...(d.motion??[]).filter(row=>row.id!==r.id),r]}};
});
function select(id:string){
 creating.value=draft.value=undefined;selected.value=id;message.value='';highlight.value=undefined;pick.value=false;
}
function create(s:Signal=suggested,t:Target='visual'){
 select('');
 const channel=t==='leading'||t==='trailing'?'y':'scale';
 creating.value=feedback(s,t,channel);
}
if(props.editState&&!rules.value.some(r=>r.when===suggested))create();
function write(id:string,next?:MotionRule){
 const product=copy(props.product),d=product.definitions[def.value.id]??=copy(def.value);
 const rows=d.motion??=[];
 const index=rows.findIndex(r=>r.id===id);
 if(index>=0)rows.splice(index,1);
 if(next)rows.splice(index<0?rows.length:index,0,copy(next));
 if(rows.length)d.motion=rows;else delete d.motion;
 const defs=mergeLayer(product).definitions;
 for(const row of Object.values(defs).filter(row=>row.id===d.id||row.inheritedApi===d.id)){
  const error=checkRules(effective(defs,row));
  if(error){message.value=row.name+' · '+error;draft.value=undefined;return}
 }
 const focus=next?.id??(inherited(id)?id:rows[0]?.id??'');
 select(focus);
 emit('save',product);
}
function change(r:MotionRule){
 if(creating.value?.id===r.id){draft.value=undefined;creating.value=r;message.value='';return}
 write(r.id,r);
}
function addQuick(){
 const rule=feedback();
 write(rule.id,rule);
}
function patch(p:Partial<MotionRule>){if(current.value)change({...current.value,...p})}
function duplicate(rule:MotionRule){
 const id=crypto.randomUUID();
 write(id,{...rule,id,disabled:true});
}
function remove(rule:MotionRule){
 if(inherited(rule.id))write(rule.id,{...rule,disabled:true});
 else write(rule.id);
}
function chooseTarget(t:Target){
 pick.value=false;
 if(current.value)patch({target:t});else create(suggested,t);
 highlight.value=t;
}
function layer(el:Element){
 const part=el.closest<HTMLElement>('[data-motion-part]')?.dataset.motionPart??(el.matches('[data-motion-hit]')?'visual':undefined);
 if(part&&Object.hasOwn(targets,part)){chooseTarget(part as Target);drawer.value=true}
}
defineExpose({layer});
function report(value:Status){status.value=value;if(value.changes.length)last.value=value.changes}
let timer:ReturnType<typeof setTimeout>|undefined;
function stop(){clearTimeout(timer);playing.value=undefined}
function replay(){
 stop();
 if(status.value.active.includes('pressed')&&!pin.value)return;
 const signal=current.value?.when??suggested;
 playing.value=signal;
 const times=rules.value.filter(r=>r.when===signal).map(r=>r.enter.token?durations.value[r.enter.token]:r.enter.durationMs);
 timer=setTimeout(stop,(Math.max(0,...times.filter(Number.isFinite))+220)*(slow.value?4:1));
}
onBeforeUnmount(()=>{stop();emit('stage')});
watch(owner,()=>{select('');stop();pin.value='';last.value=[]});
function resize(e:PointerEvent){
 const handle=e.currentTarget as HTMLElement;
 handle.setPointerCapture(e.pointerId);
 const y=e.clientY,h=height.value;
 handle.onpointermove=ev=>{height.value=Math.max(180,Math.min(window.innerHeight*.7,h+y-ev.clientY))};
 handle.onlostpointercapture=()=>{handle.onpointermove=null};
}
async function download(){
 if(!data.value)return;
 try{
  message.value='';
  await exportComposition({product:sample.value,itemId:def.value.id,definitionId:def.value.id,data:data.value,durations:durations.value,
   specimen:{theme:store.previewAppearance,density:props.density,platform:props.platform}},def.value.id+'.html',props.sheet);
 }catch(e){message.value=String(e)}
}
const ms=(r:MotionRule,k:'enter'|'exit')=>r[k].token?durations.value[r[k].token!]??'?':r[k].durationMs;
const groups=computed(()=>signals.map(s=>({s,rows:rules.value.filter(r=>r.when===s)})).filter(g=>g.rows.length));
const drawer=ref(!!props.editState);
function openRule(id:string){select(id);drawer.value=true}
function showMap(r:MotionRule){select(r.id);mode.value='graph'}
function setChannel(key:Channel){patch({channel:key,value:initial(key)})}
function preview(value?:number){draft.value=value===undefined||!current.value?undefined:{...current.value,value}}
</script>

<template>
 <div class="motion-ui motion-main" :class="{expanded}" @keydown.esc="creating=undefined;draft=undefined;pick=false;stop();expanded=false">
  <div class="m-row motion-head">
   <select v-if="derived.length" v-model="owner" aria-label="Motion definition">
    <option :value="id">Button · All sizes</option>
    <option v-for="d in derived" :key="d.id" :value="d.id">{{d.name}} · Local</option>
   </select>
   <strong v-else>{{def.name}} · All sizes</strong>
   <button :aria-pressed="!pin" @click="stop();pin=''">Interact</button>
   <select v-model="pin" aria-label="Pin state" @change="stop">
    <option value="">Pin state</option><option v-for="s in signals" :key="s" :value="s">{{titles[s]}}</option><option value="disabled">Disabled</option>
   </select>
   <button @click="playing?stop():replay()">{{playing?'Cancel':'Replay'}}</button>
   <button aria-label="Preview speed" @click="slow=!slow">{{slow?'0.25×':'1×'}}</button>
   <button class="inspect-toggle" @click="drawer=true">Inspector</button>
  </div>
  <div ref="stage" class="workbench-stage motion-stage" :data-background="plane" :data-theme="store.previewAppearance" :data-density="density" :data-platform="platform" :style="bg"
   @click.capture.prevent="!pick&&$event.stopPropagation()" @submit.capture.prevent.stop @pointerdown.capture="stop" @keydown.capture="stop">
   <div class="workbench-stage__zoom" v-layer-source :style="{zoom}">
    <CompositionPreview :key="def.id" :tree="tree" :definitions="liveDefs" :item-id="def.id" :playback="playback" :durations="durations" sample
     @motion-status="report" @pick-target="chooseTarget"/>
   </div>
  </div>
  <div class="motion-panel" :style="{height:expanded?'65dvh':height+'px'}">
   <button aria-label="Resize motion panel" class="handle" @pointerdown="resize" @keydown.up.prevent="height+=20" @keydown.down.prevent="height=Math.max(180,height-20)"/>
   <div class="m-row mode">
    <SegmentedControl v-model="mode" size="sm" label="Motion editor" :items="[{value:'rules',label:'Rules'},{value:'graph',label:'Graph'}]" />
    <button aria-label="Expand motion map" v-if="mode==='graph'||expanded" @click="expanded=!expanded">{{expanded?'Restore':'Expand'}}</button>
    <Button size="sm" intent="action" treatment="subtle" @click="create();drawer=true">+ Add motion</Button>
   </div>
   <small v-if="problem||message" role="alert">{{message||problem}}</small>
   <div v-show="mode==='graph'" class="motion-map"><MotionGraph :durations="durations" :rules="rules" :selection="current?.id??''" :signal="current?.when??suggested" :status="status"
    @select="openRule" @change="change" @add="(s,t)=>{create(s,t);drawer=true}" @preview="draft=$event" @remove="remove" @pick="chooseTarget"/></div>
   <div class="rule-list" v-if="mode==='rules'">
    <div v-if="!rules.length" class="empty">
     <strong>How should {{def.name}} respond?</strong>
     <div class="m-row"><Button size="sm" @click="addQuick">Press feedback</Button><button @click="create();drawer=true">Custom</button></div>
     <small>Pressed → Visual · Scale 0.93 · 80 / 140 ms</small>
    </div>
    <section v-for="group in groups" :key="group.s">
     <details v-for="r in group.rows" :key="r.id" :data-motion-rule="r.id" :class="{current:r.id===current?.id,off:r.disabled}">
      <summary @click="openRule(r.id)">
       {{titles[r.when]}} → {{targets[r.target]}} · {{channels[r.channel]}}
       <span @click.stop="select(r.id)"><MotionValue :rule="r" @commit="change({...r,value:$event})" @preview="draft=$event===undefined?undefined:{...r,value:$event}"/></span>
       · {{ms(r,'enter')}} / {{ms(r,'exit')}} ms
       <button @click.stop.prevent="showMap(r)">Graph ↗</button>
      </summary>
      <div class="m-row">
       <small>{{targets[r.target]}} · {{channels[r.channel]}} · {{r.enter.easing}} / {{r.exit.easing}}</small>
       <button @click="change({...r,disabled:!r.disabled})">{{r.disabled?'Enable':'Disable'}}</button>
       <button @click="duplicate(r)">Duplicate</button>
       <button @click="remove(r)">{{inherited(r.id)?'Disable locally':'Delete'}}</button>
      </div>
     </details>
    </section>
   </div>
  </div>
  <div class="m-row export">
   <button @click="download" :disabled="busy||!data||!!problem||!!creating">Export HTML</button>
   <small>{{scopeError||'Use HTML for interaction. CSS, Vue mapping and API types omit motion.'}}</small>
  </div>
 </div>
 <Teleport defer to="#motion-inspector">
  <div class="motion-ui motion-fields" :class="{drawer}">
   <div class="m-row"><strong>{{creating?'New motion':'Motion'}}</strong><button class="inspect-toggle" @click="drawer=false">Close</button></div>
   <small v-if="source">From {{source.name}} · {{current&&local(current.id)?'Local override':'Inherited'}}</small>
   <small v-else-if="inheritors.length">Inherited by {{inheritors.map(d=>d.name).join(', ')}}</small>
   <template v-if="current">
    <small v-if="!creating" :title="current.id">Rule · {{current.id.slice(0,8)}} · {{current.variant?.size??'All sizes'}}</small>
    <div class="m-row" v-if="inherited(current.id)">
     <button @click="write(current.id)" :disabled="!local(current.id)">Inherit</button>
     <button @click="patch({disabled:!current.disabled})">{{current.disabled?'Enable':'Disable locally'}}</button>
    </div>
    <label>When<select :key="current.id+message" aria-label="When" :value="current.when" @change="patch({when:($event.target as HTMLSelectElement).value as Signal})">
     <option v-for="s in signals" :key="s" :value="s">{{s==='pressed'?'Pressed · While pressed':titles[s]}}</option>
    </select></label>
    <label>Target<select :key="current.id+message" aria-label="Target" :value="current.target" @change="chooseTarget(($event.target as HTMLSelectElement).value as Target)">
     <option v-for="(name,t) in targets" :key="t" :value="t">{{name}}</option>
    </select></label>
    <div class="m-row"><button :aria-pressed="pick" @click="pick=!pick">{{pick?'Click a part…':'Pick on canvas'}}</button>
     <button @click="highlight=highlight?undefined:current.target">{{highlight?'Hide outline':'Highlight'}}</button></div>
    <label>Effect<select :key="current.id+message" aria-label="Effect" :value="current.channel" @change="setChannel(($event.target as HTMLSelectElement).value as Channel)">
     <option v-for="(name,key) in channels" :key="key" :value="key">{{name}}</option>
    </select></label>
    <div class="m-row">{{channels[current.channel]}} <MotionValue :key="current.id+current.channel" :rule="current" @preview="preview" @commit="patch({value:$event})"/></div>
    <small v-if="current.channel==='opacity'">Multiplies the visual layer opacity.</small>
    <label v-if="['scale','rotate'].includes(current.channel)">Origin<select aria-label="Origin" :value="current.origin" @change="patch({origin:($event.target as HTMLSelectElement).value as MotionRule['origin']})">
     <option v-for="o in ['center','top','bottom','left','right']" :key="o">{{o}}</option>
    </select></label>
    <label>Size<select :key="current.id+message" aria-label="Motion size" :value="current.variant?.size??''" @change="patch({variant:($event.target as HTMLSelectElement).value?{size:($event.target as HTMLSelectElement).value}:undefined})">
     <option value="">All sizes</option><option v-for="s in context.catalog.button.axes.size.choices" :key="String(s)">{{s}}</option>
    </select></label>
    <MotionTiming v-for="key in (['enter','exit'] as const)" :key="current.id+key" :name="key==='enter'?'Enter':'Exit'" :timing="current[key]" :durations="durations" @update="patch({[key]:$event})"/>
    <label><input type="checkbox" v-model="reduced"/> Simulate reduced motion</label>
    <small>Remove spatial motion{{status.reduced?' · Active':''}}</small>
    <div v-if="creating" class="m-row"><Button size="sm" @click="write(creating.id,creating)">Add rule</Button><button @click="select('')">Cancel</button></div>
    <div class="m-row" v-else>
     <button @click="patch({disabled:!current.disabled})">{{current.disabled?'Enable':'Disable'}}</button>
     <button @click="duplicate(current)">Duplicate</button>
     <button v-if="!inherited(current.id)" @click="remove(current)">Delete</button>
    </div>
    <small v-for="text in last" :key="text">{{text}}</small>
   </template>
   <small v-else>Select a rule or add motion to the component.</small>
   <small v-if="message" role="alert">{{message}}</small>
  </div>
 </Teleport>
</template>
<style src="./motion.scss" lang="scss"/>
