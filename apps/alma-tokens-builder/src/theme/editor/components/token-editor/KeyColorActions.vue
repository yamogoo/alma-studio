<script setup lang="ts">
import {computed,ref} from 'vue';
import {Button,TextInput} from '@alma-tokens/ds-vue';
import {useThemeBuilderStore} from '../../store';
import {metaColors,metaColorPath,saveKeyColors,validMetaName} from '../../metaColors';
import {setInteractiveBase} from '../../interactiveInheritance';
import {writeAppearanceReference} from '../../tokenAuthoringMutations';
import {appearancePath} from '../../tokenArchitecture';
import type {ThemeMode} from '../../domain';
const props=defineProps<{path:string;reference:string;mode:ThemeMode;base?:boolean}>();
const store=useThemeBuilderStore();
const name=ref(''),open=ref(false);
const key=computed(()=>name.value.trim().toLowerCase().replace(/\s+/g,'-'));
const problem=computed(()=>!validMetaName(key.value)||key.value in Object.prototype?'Enter a valid key name':
  metaColors(store.config).some(color=>color.name===key.value)?'Key already exists':'');
const direct=computed(()=>store.generated.colorRoles.some(token=>token.name===props.reference));
function create(){
 if(problem.value||!direct.value)return;
 const token=store.generated.canonicalTheme.find(row=>appearancePath(row)===props.path);
 if(!props.base&&!token)return;
 store.editTokens(()=>{
  saveKeyColors(store.config,[...metaColors(store.config),{name:key.value,label:name.value.trim(),light:props.reference,dark:props.reference}]);
  const alias=metaColorPath(key.value);
  if(props.base)setInteractiveBase(store.config,props.path,props.mode,alias);
  else writeAppearanceReference(store.config,token!,props.mode,alias);
 });
 open.value=false;name.value='';
}
</script>
<template>
 <template v-if="direct">
  <Button v-if="!open" size="sm" intent="action" treatment="transparent" @click="open=true">Create key color</Button>
  <form v-else @submit.prevent="create">
   <code>{{reference}}</code>
   <TextInput v-model="name" size="sm" aria-label="Key color name"/>
   <small v-if="name&&problem" role="alert">{{problem}}</small>
   <Button type="submit" size="sm" :disabled="!!problem">Create and link</Button>
   <Button type="button" size="sm" treatment="transparent" @click="open=false;name=''">Cancel</Button>
  </form>
 </template>
</template>
<style scoped>form{display:grid;gap:6px;max-width:220px}</style>
