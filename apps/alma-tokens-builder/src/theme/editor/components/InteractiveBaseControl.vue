<template>
 <div class="tb-interactive-base" :class="{'is-compact':compact}" @click.stop>
  <div v-for="mode in modes" :key="mode">
   <Text v-if="!compact" as="span" variant="label-sm">{{mode}} base · {{local(mode)?'Local':'Inherited'}}</Text>
   <TokenReferenceField compact :model-value="effective[mode]??''" :options="options" :target="path" :mode="mode" :status="local(mode)?'overridden':'inherited'" :resettable="!!local(mode)" :label="`${mode} base color`" @update:model-value="set(mode,$event)" @reset="reset(mode)"/>

   <KeyColorActions base :path="path" :mode="mode" :reference="effective[mode]??''"/>
   <Text v-if="!effective[mode]" as="span" variant="label-sm">Profile defaults</Text>
  </div>
 </div>
</template>
<script setup lang="ts">
import {computed} from 'vue';
import KeyColorActions from './token-editor/KeyColorActions.vue';
import TokenReferenceField from './token-editor/TokenReferenceField.vue';
import {Text} from '@alma-tokens/ds-vue';
import {useThemeBuilderStore} from '../store';
import type {ThemeMode} from '../domain';
import {resolveBaseColor,profileBaseColor,setInteractiveBase,resetInteractiveBase} from '../interactiveInheritance';
const props=defineProps<{path:string;options:{value:string;label:string}[];modes?:readonly ThemeMode[];compact?:boolean}>(),store=useThemeBuilderStore();
const modes=computed(()=>props.modes??['light','dark'] as const);
const local=(mode:ThemeMode)=>store.config.themes.surfaceBases?.branches[props.path]?.[mode];
const effective=computed(()=>Object.fromEntries(modes.value.map(mode=>[mode,resolveBaseColor(store.config.themes.surfaceBases,props.path,mode)?.reference??profileBaseColor(store.config.themes.aliases,props.path,mode)])));
function set(mode:ThemeMode,reference:string){if(props.options.some(option=>option.value===reference))store.editTokens(()=>setInteractiveBase(store.config,props.path,mode,reference))}
function reset(mode:ThemeMode){store.editTokens(()=>resetInteractiveBase(store.config,props.path,mode))}
</script>
<style scoped>
.tb-interactive-base{display:flex;flex-wrap:wrap;gap:8px}.tb-interactive-base>div{display:flex;align-items:center;gap:6px;min-width:180px}
.tb-interactive-base.is-compact>div{min-width:0;flex:1}.tb-interactive-base.is-compact{min-width:0}
.tb-interactive-base.is-compact>div>.token-reference-cell{flex:1;min-width:0}
</style>
