<script setup lang="ts">
import {computed,ref} from 'vue';
import {useThemeBuilderStore} from '../../store';
import {resolveBaseColor} from '../../interactiveInheritance';
import {isMetaColor,metaColors,metaColorPath,offsetStep} from '../../metaColors';
import {validateThemeColors} from '../../scopeColors';
import {resolveColorSteps,type ResolvedAlias,type ThemeMode,type ThemeBuilderConfig} from '../../domain';
import {appearanceColorIsOverridden} from '../../tokenAuthoringMutations';

const props=defineProps<{path:string;mode:ThemeMode;token:ResolvedAlias;state:string}>();
const store=useThemeBuilderStore(),error=ref('');
const binding=computed(()=>resolveBaseColor(store.config.themes.surfaceBases,props.path,props.mode));
const key=computed(()=>metaColors(store.config).find(row=>metaColorPath(row.name)===binding.value?.reference));
const amount=computed(()=>store.config.themes.surfaceBases?.offsets?.[binding.value?.source??'']?.[props.mode]?.[props.state]);
function edit(e:Event) {
 const input=e.target as HTMLInputElement;
 const base=binding.value;
 if(!base||!key.value)return;
 try{
  const value=input.valueAsNumber;
  if(input.value)offsetStep(base.reference,key.value[props.mode],resolveColorSteps(store.config.colors),value,props.path);
  const patch=(config:ThemeBuilderConfig)=>{
   const model=config.themes.surfaceBases!;
   const offsets=((model.offsets??={})[base.source]??={})[props.mode]??={};
   if(input.value)offsets[props.state]=value;
   else delete offsets[props.state];
  };
  const draft=JSON.parse(JSON.stringify(store.config));
  patch(draft);
  validateThemeColors(draft,store.generated.colorRoles,store.generated.colors);
  store.editTokens(()=>patch(store.config));
  error.value='';
 }catch(e){error.value=String(e);input.value=String(amount.value??'')}
}
</script>
<template>
 <div v-if="binding&&isMetaColor(binding.reference)&&key&&!appearanceColorIsOverridden(store.config,path,mode)" class="offset">
  <small class="base">{{key.label||key.name}} · {{mode}} · {{key[mode]}}</small>
  <label>Shift <input type="number" step="1" placeholder="Auto" :aria-label="state+' Shift'" :value="amount" @change="edit"/></label>
  <span> → {{isMetaColor(token[mode])?key[mode]:token[mode]}}{{token[mode+'A11yAdjusted' as 'lightA11yAdjusted'|'darkA11yAdjusted']?' · Auto':''}}</span>
  <small v-if="error" role="alert">{{error}}</small>
 </div>
</template>
<style scoped>
.offset{display:flex;align-items:center;gap:4px;flex-wrap:wrap;font-size:11px;color:var(--workspace-muted);overflow-wrap:anywhere}
.base{flex-basis:100%;font:inherit}
label{display:inline-flex;align-items:center;gap:4px}
input{box-sizing:border-box;width:48px;color:inherit;font:inherit;background:var(--shell-fill);border:0;border-radius:4px;padding:3px}
</style>
