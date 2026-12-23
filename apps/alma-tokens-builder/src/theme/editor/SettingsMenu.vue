<script setup lang="ts">
import {computed,ref,watch} from 'vue';
import {Button,Dialog,Field,LabeledCheckbox,MetaInfo,Select,TextInput,SegmentedControl} from '@alma-tokens/ds-vue';
import {ALMA_INTERACTION_STATES as states} from './domain';
import {RECIPES} from './tokenArchitecture';
import {semanticPathCollisions} from '../semanticPath';
import {useWorkspaceTheme} from './workspaceTheme';
import {useThemeBuilderStore} from './store';
import {activeTargets,createTarget,initialInteraction,presets,problems,profiles,resolveStates,sections,sizeLabel,
  type Interaction,type PresetId,type SettingsSection,type Target} from './projectInteraction';
import InputSettings from './InputSettings.vue';
import TransitionSettings from './TransitionSettings.vue';
import TargetSize from './TargetSize.vue';

const props=defineProps<{modelValue:boolean;previewOpen:boolean}>();
const emit=defineEmits<{'update:modelValue':[boolean];'update:previewOpen':[boolean];export:[]}>();
const store=useThemeBuilderStore(),workspaceTheme=useWorkspaceTheme();
const clone=<T,>(value:T):T=>JSON.parse(JSON.stringify(value));
const draft=ref<Interaction>(),original=ref<Interaction>();
const section=ref<SettingsSection>('Platforms'),selected=ref(''),menu=ref(false);
const smooth=ref(true);
const interfaceThemes=[
 {value:'preview',label:'Follow preview'},
 {value:'light',label:'Light'},
 {value:'dark',label:'Dark'},
 {value:'system',label:'System'},
];
const axis=ref(true),live=ref(true),save=ref(true),theme=ref<string>('preview');
const current=computed(()=>draft.value!.targets.find(t=>t.id===selected.value)??draft.value!.targets[0]);
const enabled=computed(()=>activeTargets(draft.value!));
const options=computed(()=>draft.value!.targets.map(t=>({value:t.id,label:t.name})));
const primary=computed(()=>options.value.filter(o=>enabled.value.some(t=>t.id===o.value)));
const presetIds=Object.keys(presets) as PresetId[];
const compare=computed(()=>resolveStates(draft.value,'Surface',states));
const errors=computed(()=>{
 const result=problems(draft.value!);
 const ref=draft.value!.themeTransition.durationRef;
 if(ref&&!store.generated.foundations.some(t=>t.name===ref))result.push('Missing duration token '+ref+'. Reset Theme Transitions.');
 return result;
});
const collisions=computed(()=>axis.value?[]:semanticPathCollisions([...store.generated.canonicalTheme.map(t=>t.id),...store.generated.components.map(t=>t.id),...store.config.opacity.map(t=>t.id)],false));
const changed=computed(()=>JSON.stringify(original.value)!==JSON.stringify(draft.value));
const title=(s:string)=>s[0].toUpperCase()+s.slice(1);
const review=computed(()=>{
 const before=original.value!,after=draft.value!;
 const rows:string[]=[];
 for(const target of after.targets){
  const old=before.targets.find(t=>t.id===target.id);
  if(JSON.stringify(old)!==JSON.stringify(target))rows.push(target.name+' · '+(target.enabled?target.profile+' · '+sizeLabel(target):'Disabled'));
 }
 for(const target of before.targets)if(!after.targets.some(t=>t.id===target.id))rows.push('Remove '+target.name);
 if(before.defaultTargetId!==after.defaultTargetId)rows.push('Primary · '+enabled.value.find(t=>t.id===after.defaultTargetId)?.name);
 const scope=(p:Interaction,s:string)=>resolveStates(p,'Surface',[s]).shared.length?'Shared':
   activeTargets(p).filter(t=>resolveStates(p,'Surface',[s],t.id).shared.length).map(t=>t.name).join(', ')||'Inactive';
 for(const state of states){
   const from=scope(before,state),to=scope(after,state);
   if(from===to)continue;
   const themes=store.config.themes;
   const countPaths=(values?:object)=>Object.keys(values??{}).filter(k=>k.endsWith('/'+state)||k.includes('/state/'+state+'/')).length;
   const count=countPaths(themes.stateOverrides)+countPaths(themes.transparency?.overrides)+
     after.targets.reduce((total,t)=>total+countPaths(t.overrides.cells)+countPaths(t.overrides.opacity),0)+
     [...Object.values(themes.default?.surfaceEffects??{}),...themes.extended.roles.map(role=>role.effect)].filter(bindings=>bindings?.[state]).length;
   rows.push(title(state)+' · '+from+' → '+to+' · '+count+' overrides preserved');
 }
 for(const recipe of RECIPES){
  const n=resolveStates(before,recipe.id,recipe.stateModel).shared.length,m=resolveStates(after,recipe.id,recipe.stateModel).shared.length;
  if(n!==m)rows.push(recipe.id+' · '+n+' → '+m+' shared states');
 }
 for(const key of ['channels','states','themeTransition','output','outputIds'] as const)if(JSON.stringify(before[key])!==JSON.stringify(after[key]))rows.push(title(key)+' changed');
 if(axis.value!==store.config.settings!.includeSemanticAxis)rows.push('Token naming changed');
 return rows;
});
watch(()=>props.modelValue,open=>{
 if(!open)return;
 const value=store.project??initialInteraction(store.config,true);
 original.value=clone(value);draft.value=clone(value);
 section.value=store.settingsSection??'Platforms';menu.value=false;
 selected.value=store.activeTarget?.id??value.defaultTargetId;
 axis.value=store.config.settings!.includeSemanticAxis!==false;
 save.value=store.saveDraft;live.value=props.previewOpen;theme.value=workspaceTheme.mode;
 smooth.value=workspaceTheme.smooth;
});
function go(value:SettingsSection){section.value=value;menu.value=false;}
function adopt(){if(draft.value!.output==='Legacy')draft.value!.output='Shared';}
function add(id:PresetId,source?:Target){
 adopt();
 const p=draft.value!;
 let key:string=id,n=1;
 while(p.targets.some(t=>t.id===key))key=id+'-'+(++n);
 const t=source?clone(source):createTarget(id,key);
 t.id=key;
 if(source||n>1)t.name+=' '+n;
 t.enabled=true;p.targets.push(t);selected.value=t.id;
 if(enabled.value.length===1)p.defaultTargetId=t.id;
 if(id==='custom')go('Input & States');
}
function toggle(t:Target){
 adopt();t.enabled=!t.enabled;
 if(!t.enabled&&draft.value!.outputIds)draft.value!.outputIds=draft.value!.outputIds.filter(id=>id!==t.id);
 if(!enabled.value.some(item=>item.id===draft.value!.defaultTargetId))draft.value!.defaultTargetId=enabled.value[0]?.id??'';
}
function remove(t:Target){
 const p=draft.value!;
 if(p.targets.length===1||p.outputIds?.includes(t.id))return;
 if(t.enabled)toggle(t);
 p.targets=p.targets.filter(item=>item!==t);
 selected.value=p.defaultTargetId;
}
function reset(t:Target,id=t.preset.id){
 adopt();
 const fresh=createTarget(id,t.id);
 Object.assign(t,fresh,{name:id===t.preset.id?t.name:fresh.name,enabled:t.enabled,overrides:{cells:t.overrides.cells,opacity:t.overrides.opacity}});
}
function output(id:string,checked:boolean){
 const p=draft.value!;
 p.outputIds=checked?[...(p.outputIds??[]),id]:p.outputIds?.filter(key=>key!==id);
}
function close(){emit('update:modelValue',false);}
const projectChanged=computed(()=>changed.value||axis.value!==(store.config.settings!.includeSemanticAxis!==false));
const blocked=computed(()=>projectChanged.value&&(errors.value.length>0||collisions.value.length>0));
function apply(){
 if(blocked.value)return;
 if(projectChanged.value){
   store.editTokens(()=>{
     if(draft.value?.output==='Legacy'&&draft.value.themeTransition.mode==='Blend')draft.value.output='Shared';
     const settings=store.config.settings!;
     if(changed.value)settings.interaction=clone(draft.value!);
     settings.includeSemanticAxis=axis.value;
   });
   store.previewTarget='';store.showInactive=false;
 }
 if(!store.projectName)store.setSaveDraft(save.value);
 void workspaceTheme.configure(theme.value,smooth.value);
 emit('update:previewOpen',live.value);close();
}
</script>

<template>
 <Dialog :open="modelValue" title="Settings" content-class="workspace-settings" @update:open="close">
  <div v-if="draft" class="settings-layout" :class="{'show-menu':menu}">
   <nav aria-label="Settings sections">
    <template v-for="item in sections" :key="item">
     <strong v-if="item==='Platforms'||item==='Editor'">{{item==='Editor'?'Preferences':'Project'}}</strong>
     <Button size="sm" intent="action" treatment="transparent" :aria-current="item===section?'page':undefined" @click="go(item)">{{item}}</Button>
    </template>
   </nav>
   <section :key="section" class="settings-content" :aria-label="section">
    <Button class="back-menu" size="sm" treatment="transparent" @click="menu=true">‹ Sections</Button>
    <h2>{{section}}</h2>
    <div v-if="draft.output==='Legacy'&&section!=='Editor'" class="settings-line">
     <small>Legacy output keeps all authored states.</small>
     <Button size="sm" @click="adopt">Use platform recommendations</Button>
    </div>
    <div v-if="draft.conflict&&section!=='Editor'">
     <p>Minimum target size differs between legacy sources. Choose the value to keep.</p>
     <Button v-for="(size,key) in draft.conflict" :key="key" size="sm" @click="draft.targets[0].overrides.minimum={value:size,unit:'px'};delete draft.conflict;adopt()">{{key==='platform'?'platform.interaction':'axes.platform'}} · {{size}} px</Button>
    </div>
    <Field v-if="['Input & States','Target Size','Theme Transitions'].includes(section)" label="Customize target">
     <Select v-model="selected" aria-label="Customize target" :items="options"/>
    </Field>
    <template v-if="section==='Platforms'">
     <div class="settings-line">
      <Field label="Primary target"><Select v-model="draft.defaultTargetId" :items="primary" aria-label="Primary target"/></Field>
      <b>Shared · {{compare.shared.length}} states</b>
     </div>
     <article v-for="t in draft.targets" :key="t.id" :aria-label="t.name">
      <div class="target-fields">
       <Field label="Name"><TextInput v-model="t.name" :aria-label="'Target name '+t.id"/></Field>
       <Field label="Preset"><Select :model-value="t.preset.id" :items="presetIds.map(value=>({value,label:presets[value].name}))" :aria-label="'Preset '+t.name" @update:model-value="reset(t,$event as PresetId)"/></Field>
       <Field label="Input"><Select v-model="t.profile" :items="profiles.map(value=>({value,label:value}))" :aria-label="'Input '+t.name" @update:model-value="delete t.overrides.inputs;adopt()"/></Field>
       <Field label="Target size"><Button size="sm" intent="neutral" treatment="transparent" :title="t.overrides.minimum?'Explicit value':'Preset v'+t.preset.version" @click="selected=t.id;go('Target Size')">{{sizeLabel(t)}}</Button></Field>
       <Field label="States">{{t.enabled?resolveStates(draft,'Surface',states,t.id).shared.length:'Off'}}</Field>
      </div>
      <div class="settings-line">
       <Button size="sm" intent="neutral" treatment="subtle" @click="selected=t.id;go('Input & States')">Customize</Button>
       <Button size="sm" intent="neutral" treatment="transparent" @click="add(t.preset.id,t)">Duplicate</Button>
       <Button size="sm" intent="neutral" treatment="transparent" @click="toggle(t)">{{t.enabled?'Disable':'Enable'}}</Button>
       <Button size="sm" intent="neutral" treatment="transparent" @click="reset(t)">Reset</Button>
       <Button v-if="!t.enabled" size="sm" intent="neutral" treatment="transparent" :disabled="draft.targets.length===1||draft.outputIds?.includes(t.id)" @click="remove(t)">Delete</Button>
      </div>
     </article>
     <strong>Add platform</strong>
     <div class="settings-line">
      <Button v-for="id in presetIds" :key="id" size="sm" intent="neutral" treatment="subtle" @click="add(id)">+ {{presets[id].name}}</Button>
     </div>
     <div v-for="d in compare.decisions" :key="d.target.id" class="settings-line">
      <strong>{{d.target.name}}</strong>
      <Button v-for="r in d.rows.filter(r=>r.conditional||!r.allowed||compare.extra.includes(r.state))" :key="r.state" size="sm" treatment="transparent" @click="selected=d.target.id;go('Input & States')">{{title(r.state)}} · {{r.reason}}</Button>
     </div>
    </template>
    <InputSettings v-else-if="section==='Input & States'" :target="current" :project="draft" @edit="adopt" @target="selected=$event"/>
    <TargetSize v-else-if="section==='Target Size'" :target="current" @edit="adopt"/>
    <template v-else-if="section==='Accessibility'">
     <strong>Visible focus is required for keyboard, D-pad and rotary navigation.</strong>
     <p>Contrast validator · {{store.strictMode}} · {{store.contrast.filter(r=>r.status==='fail').length}} failed checks</p>
     <p>Content contrast · {{store.config.platform.contrast}} · Platform / Visual baseline</p>
     <p>System reduced motion and forced colors use instant theme changes. Test keyboard focus with Tab.</p>
     <TargetSize :target="current" preview-only/>
    </template>
    <TransitionSettings v-else-if="section==='Theme Transitions'" :target="current" :project="draft" @enable="adopt"/>
    <template v-else-if="section==='Output'">
     <Field label="Output"><Select v-model="draft.output" aria-label="Output mode" :items="['Shared','Targeted'].map(value=>({value,label:value}))"/></Field>
     <template v-if="draft.output==='Targeted'">
      <LabeledCheckbox v-for="t in enabled" :key="t.id" :label="t.name" :model-value="!!draft.outputIds?.includes(t.id)" @update:model-value="output(t.id,$event)"/>
      <small>Web ZIP creates a separate folder for each selected target. Native profiles are design references only.</small>
     </template>
     <small v-else-if="draft.output==='Shared'&&enabled.length>1">Shared uses common bindings. {{enabled.reduce((n,t)=>n+Object.keys(t.overrides.cells??{}).length+Object.keys(t.overrides.opacity??{}).length,0)}} target bindings excluded.</small>
     <LabeledCheckbox v-model="axis" label="Include axis names in token paths"/>
     <p v-for="collision in collisions.slice(0,6)" :key="collision.path" role="alert">{{collision.path}} · {{collision.canonicalPaths.join(', ')}}</p>
     <Button size="sm" :disabled="!!errors.length||!!collisions.length" @click="apply();emit('export')">Apply and open Export</Button>
    </template>
    <template v-else>
     <Field label="Interface theme"><SegmentedControl v-model="theme" label="Interface theme" :items="interfaceThemes" size="sm"/></Field>
     <LabeledCheckbox v-model="smooth" label="Smooth interface theme changes" size="sm"/>
     <div class="settings-line">
      <Button size="sm" treatment="transparent" @click="go('Theme Transitions')">Design system transitions</Button>
      <small>{{draft.themeTransition.mode}}</small>
     </div>
     <LabeledCheckbox v-model="live" label="Show live preview" size="sm"/>
     <LabeledCheckbox v-if="!store.projectName" v-model="save" size="sm" label="Save draft on this device"/>
     <MetaInfo align-vertical="center" message="Alma Tokens" version="0.1.0"/>
    </template>
   </section>
  </div>
  <template #footer>
   <footer v-if="draft" class="settings-footer">
    <div>
     <div v-for="error in errors" :key="error" role="alert">{{error}}</div>
     <details v-if="review.length"><summary>Review changes · {{review[0]}}</summary><div v-for="line in review" :key="line">{{line}}</div></details>
     <small v-else>{{enabled.length}} active · Shared · {{compare.shared.length}} states</small>
    </div>
    <Button size="sm" treatment="transparent" intent="neutral" @click="close">Cancel</Button>
    <Button size="sm" intent="action" treatment="solid" :disabled="blocked" @click="apply">Apply</Button>
   </footer>
  </template>
 </Dialog>
</template>
