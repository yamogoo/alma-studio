<script setup lang="ts">
import {computed} from 'vue';
import {AccordionSection,Button,LabeledCheckbox,Text} from '@alma-tokens/ds-vue';
import type {ExportFacet,FacetExclusions} from '../../dtcg/facets';
import type {FacetSummary} from '../../services';

const props=defineProps<{registry:FacetSummary;modelValue:FacetExclusions}>();
const emit=defineEmits<{'update:modelValue':[value:FacetExclusions]}>();
const groups=computed(()=>props.registry.groups);
const hasExclusions=computed(()=>Object.values(props.modelValue).some(values=>values.length));
const checked=(facet:ExportFacet,value:string)=>!props.modelValue[facet]?.includes(value);
function setExcluded(facet:ExportFacet,values:string[]){
 const next={...props.modelValue};
 if(values.length)next[facet]=values;else delete next[facet];
 emit('update:modelValue',next);
}
function toggle(facet:ExportFacet,value:string,include:boolean){
 const values=props.modelValue[facet]??[];
 setExcluded(facet,include?values.filter(item=>item!==value):[...new Set([...values,value])]);
}
function label(facet:ExportFacet,value:string){
 const count=props.registry.required[JSON.stringify([facet,value])];
 return count?`${value} (${count} required)`:value;
}
</script>

<template>
 <section class="export-facets" aria-label="Export facets">
  <AccordionSection :title="'Export facets · '+registry.total.toLocaleString()+' tokens'" :default-expanded="true">
   <template #actions><Button size="sm" intent="neutral" treatment="transparent" :disabled="!hasExclusions" @click="emit('update:modelValue',{})">Reset selection</Button></template>
   <Text as="p" variant="body-sm" color="secondary" role="status">{{registry.total.toLocaleString()}} tokens selected<span v-if="registry.recipeCount"> · {{registry.recipeCount}} recipes</span><span v-if="registry.dependencies"> ({{registry.dependencies.toLocaleString()}} required dependencies included)</span>.</Text>
   <div class="facet-groups">
    <div v-for="group in groups" :key="group.id" class="facet-group" role="group" :aria-label="group.label">
     <div class="facet-heading">
      <Text as="h3" variant="label-md">{{group.label}} <Text variant="caption-sm" color="secondary">{{group.values.filter(value=>checked(group.id,value)).length}}/{{group.values.length}}</Text></Text>
      <Button size="sm" intent="neutral" treatment="transparent" :aria-label="`${group.values.some(value=>!checked(group.id,value))?'Select all':'Clear'} ${group.label}`" @click="setExcluded(group.id,group.values.some(value=>!checked(group.id,value))?[]:group.values)">{{group.values.some(value=>!checked(group.id,value))?'Select all':'Clear'}}</Button>
     </div>
     <div class="facet-values">
      <LabeledCheckbox v-for="value in group.values" :key="value" :model-value="checked(group.id,value)" :label="label(group.id,value)" :aria-label="`Include ${group.label}: ${value}`" @update:model-value="toggle(group.id,value,$event)"/>
     </div>
    </div>
   </div>
  </AccordionSection>
 </section>
</template>

<style scoped lang="scss">
@use '../../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss' as *;
@use '../../../../../../../packages/tokens/scss/prefix' as *;
.export-facets, .facet-groups { display:grid; min-width:0; }
.facet-groups { margin-block-start:$spacing-3; }
.facet-group { display:flex; flex-wrap:wrap; align-items:start; gap:$spacing-3; padding-block:$spacing-3; }
.facet-group + .facet-group { border-block-start:var(--#{$prefix}-sizing-strokewidth-2) solid var(--workspace-border); }
.facet-heading { display:flex; flex:1 1 17%; align-items:center; justify-content:space-between; gap:$spacing-2; }
.facet-heading h3 { margin:0; }
.facet-values { display:flex; flex:4 1 76%; flex-wrap:wrap; gap:$spacing-3 $spacing-5; min-width:0; padding-block:$spacing-2; }
.facet-values :deep(label) { max-width:100%; overflow-wrap:anywhere; }
</style>
