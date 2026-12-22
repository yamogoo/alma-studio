<script setup lang="ts">
import {computed,ref} from 'vue';
import {Button,Select,LabeledCheckbox} from '@alma-tokens/ds-vue';
import {useThemeBuilderStore} from '../../store';
import {activeTargets,resolveStates,sizeLabel} from '../../projectInteraction';
const props=defineProps<{owner:string;contract:readonly string[];editable?:boolean}>();
const store=useThemeBuilderStore(),compare=ref(false);
const model=computed(()=>resolveStates(store.project,props.owner,props.contract));
const targets=computed(()=>store.project?activeTargets(store.project):[]);
const options=computed(()=>[{value:'shared',label:'Shared · '+model.value.shared.length+' states'},...model.value.decisions.map(({target,rows})=>({value:target.id,label:target.name+' · '+rows.filter(r=>r.allowed).length+' states'}))]);
</script>
<template>
 <div v-if="targets.length&&store.project?.output!=='Legacy'" class="target-scope">
  <Select v-if="targets.length>1" :model-value="store.activeTarget?.id??'shared'" :items="options" aria-label="Preview target" size="sm" @update:model-value="store.previewTarget=$event==='shared'?'':$event"/>
  <span v-else>{{targets[0].name}} · {{model.shared.length}} states</span>
  <Button v-if="targets.length>1" size="sm" intent="neutral" treatment="transparent" :aria-expanded="compare" @click="compare=!compare">{{model.extra.length?model.extra.length+' platform-specific state'+(model.extra.length===1?'':'s'):'Compare'}}</Button>
  <LabeledCheckbox v-if="editable&&model.inactive.length" v-model="store.showInactive" label="Show inactive" size="sm"/>
  <template v-if="editable&&store.activeTarget">
    <Button size="sm" intent="neutral" :treatment="!store.overrideMode?'subtle':'transparent'" @click="store.overrideMode=false">Edit shared</Button>
    <Button size="sm" intent="neutral" :treatment="store.overrideMode?'subtle':'transparent'" @click="store.overrideMode=true">Override for this target</Button>
  </template>
  <Button size="sm" intent="neutral" treatment="transparent" @click="store.openSettings('Input & States')">Project settings</Button>
  <div v-if="compare" class="comparison">
   <div v-for="{target,rows} in model.decisions" :key="target.id"><strong>{{target.name}} · {{sizeLabel(target)}}</strong>
    <span v-for="row in rows.filter(r=>!r.allowed||r.conditional||model.extra.includes(r.state))" :key="row.state"> · {{row.state}} — {{row.reason}}</span>
   </div>
  </div>
 </div>
</template>
<style scoped>
.target-scope{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-block:8px;color:var(--workspace-muted);font:var(--shell-font)}
.target-scope>:first-child{width:auto;max-width:100%}
.comparison{flex-basis:100%;line-height:1.8}
</style>
