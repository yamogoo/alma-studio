<template>
 <section class="surface-prominence-settings" aria-label="Prominence tone model">
  <slot name="base"/>
  <div v-for="level in levels" :key="level" class="surface-prominence-tone">
   <Field :label="level==='low'?'Low · base':humanize(level)" :title="scope==='global'?'Surface default':local(level)?'Local override':'Inherited'">
    <NumericTokenCell :model-value="effective[level]" type="number" size="sm" :validate="validateTone" :aria-label="`${humanize(level)} prominence tone`" @update:model-value="write(level,$event)">
     <template v-if="effective[level]>0" #leading-slot><span aria-hidden="true">+</span></template>
    </NumericTokenCell>
   </Field>
   <Button v-if="scope==='global'?effective[level]!==defaults[level]:local(level)" class="surface-tone-reset" size="sm" intent="action" treatment="transparent" :aria-label="`Reset ${level} prominence tone`" @click="reset(level)">Reset</Button>
  </div>
  <div class="surface-prominence-tone">
   <Field label="Border offset" title="Default for treatments without their own Default Border offset">
    <NumericTokenCell :model-value="borderOffset" type="number" size="sm" :validate="validateTone" aria-label="Surface border tone offset" @update:model-value="writeBorder">
     <template v-if="borderOffset>0" #leading-slot><span aria-hidden="true">+</span></template>
    </NumericTokenCell>
   </Field>
   <Button v-if="borderOffset!==DEFAULT_SURFACE_BORDER_TONE_OFFSET" class="surface-tone-reset" size="sm" intent="action" treatment="transparent" aria-label="Reset Surface border tone offset" @click="writeBorder(DEFAULT_SURFACE_BORDER_TONE_OFFSET)">Reset</Button>
  </div>
 </section>
</template>
<script setup lang="ts">
import {computed} from 'vue';
import {Field,Button} from '@alma-tokens/ds-vue';
import NumericTokenCell from './NumericTokenCell.vue';
import {useThemeBuilderStore} from '../../store';
import {DEFAULT_SURFACE_BORDER_TONE_OFFSET,defaultSurfaceModel,effectiveProminenceTones,type SurfaceProminence} from '../../surfaceModel';
import {ALMA_SURFACE_MODEL_ROOT} from '../../domain';
const props=defineProps<{intent:string;treatment:string}>(),store=useThemeBuilderStore();
const scope=defineModel<string>('scope',{default:'global'});
const levels=['low','medium','high']as const,defaults=defaultSurfaceModel().tones;
const path=computed(()=>`${ALMA_SURFACE_MODEL_ROOT}/intent/${props.intent}${scope.value==='treatment'?`/treatment/${props.treatment}`:''}`);
const model=computed(()=>store.config.themes.surfaceModel?.version===3?store.config.themes.surfaceModel:defaultSurfaceModel());
const borderOffset=computed(()=>model.value.borderToneOffset??DEFAULT_SURFACE_BORDER_TONE_OFFSET);
const effective=computed(()=>scope.value==='global'?model.value.tones:effectiveProminenceTones(model.value,path.value));
const local=(level:SurfaceProminence)=>Object.hasOwn((scope.value==='intent'?model.value.overrides[props.intent]?.tones:model.value.overrides[props.intent]?.treatments?.[props.treatment])??{},level);
const humanize=(value:string)=>value.replace(/^./,c=>c.toUpperCase());
const validateTone=(value:number)=>Number.isSafeInteger(value)?undefined:'Enter a whole number of tones.';
function editable(){const current=store.config.themes.surfaceModel;if(current?.version===3)return current;const next={...defaultSurfaceModel(),...current?.protectedSources?{protectedSources:current.protectedSources}:{},...current?.legacyFigmaValues?{legacyFigmaValues:current.legacyFigmaValues}:{}};store.config.themes.surfaceModel=next;return next}
function writeBorder(value:number){if(Number.isSafeInteger(value))store.editTokens(()=>{editable().borderToneOffset=value})}
function write(level:SurfaceProminence,value:number){if(!Number.isSafeInteger(value))return;store.editTokens(()=>{const current=editable();if(scope.value==='global')current.tones[level]=value;else{const branch=current.overrides[props.intent]??={};if(scope.value==='intent'){branch.tones??={};branch.tones[level]=value}else{branch.treatments??={};branch.treatments[props.treatment]??={};branch.treatments[props.treatment][level]=value}}})}
function reset(level:SurfaceProminence){store.editTokens(()=>{const current=editable();if(scope.value==='global')current.tones[level]=defaults[level];else{const branch=current.overrides[props.intent];if(!branch)return;if(scope.value==='intent'&&branch.tones){delete branch.tones[level];if(!Object.keys(branch.tones).length)delete branch.tones}else if(branch.treatments?.[props.treatment]){delete branch.treatments[props.treatment][level];if(!Object.keys(branch.treatments[props.treatment]).length)delete branch.treatments[props.treatment];if(!Object.keys(branch.treatments).length)delete branch.treatments}if(!Object.keys(branch).length)delete current.overrides[props.intent]}})}
</script>
<style scoped lang="scss">
@use "../../../../../../../packages/tokens/scss/prefix" as *;
@use "../../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss" as *;
@use "../../../../../../../packages/tokens/scss/foundation/typography/metrics.scss" as type;
.surface-prominence-settings { display: grid; gap: $spacing-2; }
.surface-prominence-tone {
  position: relative; min-width: 0;
  :deep(.#{$prefix}-field) {
    display: grid; grid-template-columns: var(--surface-setup-label-width) minmax(0, 1fr);
    align-items: center; gap: $spacing-4; padding-block: $spacing-2;
  }
  :deep(.#{$prefix}-field__label) { font-size: type.$font-size-2; line-height: type.$line-height-2; color: var(--workspace-muted); font-weight: 400; }
  :deep(.#{$prefix}-input) {
    --input-height: var(--#{$prefix}-sizing-size-5);
    --input-radius: #{$spacing-4};
    gap: 0; padding-inline: $spacing-4 $spacing-3;
    box-shadow: none;
    font-size: type.$font-size-2;
  }
  :deep(.#{$prefix}-input input) { font-size: type.$font-size-2; padding: 0; }
  :deep(.#{$prefix}-input__leading-slot) { color: inherit; font: inherit; }
  :deep(.#{$prefix}-input__number-stepper .#{$prefix}-icon-button) {
    --#{$prefix}-button-surface-height: #{$spacing-5};
    --#{$prefix}-button-surface-padding-inline: 0;
    color: inherit;
  }
  :deep(.#{$prefix}-input__number-stepper .#{$prefix}-icon) { width: $spacing-4; height: $spacing-4; }
}
.surface-tone-reset {
  position: absolute; inset-inline-end: $spacing-8; inset-block-start: $spacing-2;
  height: var(--#{$prefix}-sizing-size-5); min-height: var(--#{$prefix}-sizing-size-5);
  font-size: type.$font-size-2; opacity: 0;
}
.surface-prominence-tone:hover .surface-tone-reset, .surface-prominence-tone:focus-within .surface-tone-reset { opacity: 1; }
</style>
