<template>
  <section class="material-generator">
    <p>Generate Material Design 3 tokens from a source color. Includes both color schemes, baseline typography, shape, state, elevation and motion.</p>
    <div class="specialized-settings">
      <Field label="Source color"><TextInput v-model="sourceColor" aria-label="MD3 source color"/></Field>
      <Field label="Color variant"><EnumTokenCell v-model="variant" :options="MATERIAL_VARIANTS.map(value=>({value,label:value}))" label="MD3 color variant"/></Field>
      <Field label="Contrast"><input v-model.number="contrastLevel" aria-label="MD3 contrast level" type="number" min="-1" max="1" step="0.1"/></Field>
      <Field label="Brand font"><TextInput v-model="brandFont" aria-label="MD3 brand font"/></Field>
      <Field label="Plain font"><TextInput v-model="plainFont" aria-label="MD3 plain font"/></Field>
      <Field label="Output"><EnumTokenCell v-model="format" :options="[{value:'light',label:'DTCG JSON · Light'},{value:'dark',label:'DTCG JSON · Dark'},{value:'css',label:'CSS · both modes'}]" label="MD3 output format"/></Field>
    </div>
    <p v-if="result.error" role="alert">{{result.error}}</p>
    <template v-else-if="result.theme">
      <div class="md3-swatches" aria-label="MD3 color preview"><article v-for="role in ['primary','secondary','tertiary','surface','error'] as const" :key="role" :style="{background:result.theme.schemes.light[role],color:result.theme.schemes.light[role==='surface'?'onSurface':`on${role[0].toUpperCase()}${role.slice(1)}` as MaterialColorRole]}"><b>{{role}}</b><small>{{result.theme.schemes.light[role]}}</small></article></div>
      <div class="matrix-tools"><Button intent="accent" treatment="solid" size="sm" @click="download">Export MD3 {{format==='css'?'CSS':'DTCG JSON'}}</Button><small>{{MATERIAL_COLOR_ROLES.length}} color roles per mode · 15 type styles</small></div>
      <p v-if="message" role="status">{{message}}</p>
      <AccordionSection title="Export preview" size="sm" spacing="none" :content-padding="false" :default-expanded="true"><Code class="export-syntax-preview" :code="output.slice(0,24000)" :language="format==='css'?'css':'json'" :line-numbers="false"/><small v-if="output.length>24000">Preview truncated. Export contains the complete token set.</small></AccordionSection>
    </template>
  </section>
</template>
<script setup lang="ts">
import {computed,ref} from 'vue';
import {AccordionSection,Button,Code,Field,TextInput} from '@alma-tokens/ds-vue';
import {generateMaterialTheme,exportMaterialCss,exportMaterialJson,MATERIAL_VARIANTS,MATERIAL_COLOR_ROLES,type MaterialColorRole,type MaterialVariant} from '@alma-tokens/md3';
import EnumTokenCell from './token-editor/EnumTokenCell.vue';
const sourceColor=ref('#6750a4'),variant=ref<MaterialVariant>('tonal-spot'),contrastLevel=ref(0),brandFont=ref('Roboto'),plainFont=ref('Roboto'),format=ref<'light'|'dark'|'css'>('light'),message=ref('');
const result=computed(()=>{try{return{theme:generateMaterialTheme({sourceColor:sourceColor.value,variant:variant.value,contrastLevel:contrastLevel.value,brandFont:brandFont.value,plainFont:plainFont.value}),error:''};}catch(error){return{theme:undefined,error:error instanceof Error?error.message:String(error)};}});
const output=computed(()=>result.value.theme?(format.value==='css'?exportMaterialCss(result.value.theme):exportMaterialJson(result.value.theme,format.value)):'');
function download(){if(!output.value)return;const css=format.value==='css',url=URL.createObjectURL(new Blob([output.value],{type:css?'text/css':'application/json'})),link=document.createElement('a');link.href=url;link.download=css?'md3-theme.css':`md3-${format.value}.tokens.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),0);message.value=`Exported ${link.download}`;}
</script>
<style scoped>
.md3-swatches{display:grid;grid-template-columns:repeat(auto-fit,minmax(100px,1fr));gap:8px;margin-block:16px}.md3-swatches article{display:grid;gap:8px;padding:16px;border-radius:12px}.material-generator .export-syntax-preview{max-height:360px;}
</style>
