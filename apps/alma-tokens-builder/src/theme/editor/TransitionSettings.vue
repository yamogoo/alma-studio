<script setup lang="ts">
import {computed,ref,shallowRef,onUnmounted,watch,nextTick} from 'vue';
import {Button,TextInput,Field,Select,LabeledCheckbox,Menu} from '@alma-tokens/ds-vue';
import {durationTokens} from './workbench/motion/rules';
import {useThemeBuilderStore} from './store';
import {requestService,serviceMessage} from './services';
import {decide,transitionDefaults,validCurve,type Interaction,type Target} from './projectInteraction';
import {projectCss,runtimeModel} from './projectPaint';
import {mountProject} from './projectRuntime.js';

const emit=defineEmits<{enable:[]}>();
const props=defineProps<{project:Interaction;target:Target}>();
const store=useThemeBuilderStore();
const policy=computed(()=>props.project.themeTransition);
const from=ref('light'),to=ref('dark'),progress=ref(0),root=ref<HTMLElement>();
const sampleState=ref('Default'),held=ref(false),playing=ref(false),error=ref('');
const palettes=ref<Record<string,Record<string,string>>>({});
const model=computed(()=>{
 const model=runtimeModel(props.project,palettes.value,props.target.id);
 if(!props.target.overrides.transition&&policy.value.durationRef){
  model.transition.duration=tokens.value.find(t=>t.name===policy.value.durationRef)?.value??0;
 }
 return model;
});
const css=computed(()=>projectCss(props.project,props.target.id));
const choices=(names:string[])=>names.map(value=>({label:value,value}));
const durations:Record<string,number>={Quick:160,Standard:280,Expressive:420};
const preset=computed(()=>Object.keys(durations).find(key=>durations[key]===policy.value.duration)??'Custom');
const override=computed(()=>props.target.overrides.transition);
const tokens=computed(()=>Object.entries(durationTokens(store.generated.foundations)).map(([name,value])=>({name,value})));
const runtime=shallowRef<ReturnType<typeof mountProject>>();
watch(()=>props.target.id,async(id,_,cleanup)=>{
 const controller=new AbortController();
 cleanup(()=>controller.abort());
 try{
  error.value='';
  palettes.value=await requestService('palettes',{config:store.config,targetId:store.project?.targets.some(t=>t.enabled&&t.id===id)?id:undefined},controller.signal);
 }catch(cause){if(!controller.signal.aborted)error.value=serviceMessage(cause);}
},{immediate:true});
watch([model,root,from,to],async()=>{
 runtime.value?.dispose();runtime.value=undefined;
 if(!root.value||!Object.keys(palettes.value).length)return;
 playing.value=false;
 if(!validCurve(model.value.transition.easing))return;
 runtime.value=mountProject(root.value,model.value,value=>{
  progress.value=Math.round(value*100);
  if(value>=.5)held.value=false;
  if(value===1)playing.value=false;
 });
 runtime.value.seek(from.value,to.value,0);
},{deep:true,flush:'post'});
onUnmounted(()=>runtime.value?.dispose());
function seek(value:number){
 playing.value=false;held.value=false;
 runtime.value?.seek(from.value,to.value,value/100);
}
function play(){
 if(!runtime.value||!validCurve(model.value.transition.easing))return;
 playing.value=true;runtime.value.play();
}
async function replay(press=false){
 seek(0);held.value=press;await nextTick();
 if(press)await new Promise(requestAnimationFrame);
 play();
}
function channel(key:string,on:boolean){
 policy.value.channels=on?[...policy.value.channels,key]:policy.value.channels.filter(v=>v!==key);
}
function inputState(event:PointerEvent,state:'Hover'|'Pressed'){
 const allowed=decide(props.project,props.target,state,'Surface').allowed;
 sampleState.value=allowed&&(state!=='Hover'||model.value.hover.includes(event.pointerType))?state:'Default';
}
function setOverride(value:string){
 emit('enable');
 if(value==='Inherit')delete props.target.overrides.transition;
 else props.target.overrides.transition={mode:value==='Instant'?'Instant':'Blend',duration:policy.value.duration,easing:policy.value.easing};
}
</script>

<template>
 <component :is="'style'">{{css}}</component>
 <div class="settings-line">
  <Field label="Design system transition"><Select v-model="policy.mode" @update:model-value="emit('enable')" aria-label="Theme transition mode" :items="choices(['Instant','Blend'])"/></Field>
  <Field label="Preset"><Select :model-value="preset" aria-label="Transition preset" :items="choices([...Object.keys(durations),'Custom'])" @update:model-value="delete policy.durationRef;policy.duration=durations[$event]??policy.duration"/></Field>
  <Field label="Duration (ms)"><input aria-label="Duration (ms)" type="number" min="0" v-model.number="policy.duration" @input="delete policy.durationRef"/></Field>
  <Field v-if="tokens.length" label="Use duration"><Select :model-value="policy.durationRef??''" aria-label="Motion duration"  :items="tokens.map(t=>({value:t.name,label:t.name}))" @update:model-value="policy.durationRef=$event;policy.duration=tokens.find(t=>t.name===$event)!.value"/></Field>
  <Field label="Easing"><TextInput v-model="policy.easing" aria-label="Easing"/></Field>
  <Field label="Color interpolation"><Select v-model="policy.space" aria-label="Color interpolation" :items="choices(['oklab','srgb'])"/></Field>
 </div>
 <small v-if="policy.mode==='Instant'">Choose Blend to animate theme changes in the design system preview and web export.</small>
 <div class="settings-line">
  <LabeledCheckbox v-for="c in ['Background','Text & Icons','Borders']" :key="c" :label="c" :model-value="policy.channels.includes(c)" @update:model-value="channel(c,$event)"/>
  <LabeledCheckbox v-model="policy.system" label="Animate system changes"/>
  <LabeledCheckbox v-model="policy.local" label="Animate local scopes"/>
 </div>
 <div ref="root" class="transition-sample">
  <strong>Canvas</strong>
  <div class="settings-line">
   <Button intent="action" treatment="solid" prominence="low" data-alma-paint="surface" :data-project-state="held?'pressed':undefined"
     @pointerenter="inputState($event,'Hover')" @pointercancel="sampleState='Default'" @pointerleave="sampleState='Default'" @pointerdown="inputState($event,'Pressed')" @pointerup="inputState($event,'Hover')" @focus="sampleState='Focused'" @blur="sampleState='Default'">Button</Button>
   <TextInput aria-label="Sample input" placeholder="Input"/>
   <Menu :items="choices(['One','Two'])" label="Sample menu" size="sm"><template #trigger><Button>Menu</Button></template></Menu>
   <div class="local-panel" data-alma-project data-theme="dark">Local · Dark</div>
  </div>
 </div>
 <p v-if="error" role="alert">{{error}}</p>
 <div class="settings-line">
  <Field label="From"><Select v-model="from" :items="store.appearanceOptions" aria-label="From"/></Field>
  <Button size="sm" @click="[from,to]=[to,from]">Swap</Button>
  <Field label="To"><Select v-model="to" :items="store.appearanceOptions" aria-label="To"/></Field>
  <Button size="sm" :disabled="!runtime" @click="replay()">Replay</Button>
  <Button size="sm" :disabled="!runtime" @click="playing?(runtime?.pause(),playing=false):play()">{{playing?'Pause':'Resume'}}</Button>
  <Button size="sm" @click="replay(true)">Switch while pressed</Button>
 </div>
 <label>Theme · {{model.transition.mode==='Instant'?0:model.transition.duration}} ms · {{progress}}%
  <input aria-label="Theme progress" type="range" min="0" max="100" :value="progress" @input="seek(Number(($event.target as HTMLInputElement).value))"/>
 </label>
 <div>Component state · {{held?'Pressed':sampleState}} · Button / Surface · native state timing</div>
 <small>Low contrast, translucent or inverted text pairs switch together. Borders can blend. Reduced motion and forced colors use Instant.</small>
 <div class="settings-line">
  <Field :label="target.name"><Select :model-value="override?.mode??'Inherit'" aria-label="Target transition" :items="choices(['Inherit','Instant','Blend'])" @update:model-value="setOverride"/></Field>
  <template v-if="override?.mode==='Blend'">
   <label>Target duration <input type="number" min="0" v-model.number="override.duration"/></label>
   <Field label="Target easing"><TextInput v-model="override.easing" aria-label="Target easing"/></Field>
  </template>
  <Button size="sm" treatment="transparent" @click="project.themeTransition=transitionDefaults()">Reset to preset</Button>
 </div>
</template>
<style scoped>
.transition-sample{display:grid;gap:12px;padding:18px;border-radius:var(--shell-radius);border:1px solid var(--workspace-border)}
.local-panel{padding:14px;background:var(--alma-color-panel-bg);color:var(--alma-color-text-primary-fg);border-radius:var(--shell-radius)}
input[type=range]{display:block;width:100%;accent-color:currentColor}
</style>
