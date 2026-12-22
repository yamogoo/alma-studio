<template>
 <div class="token-reference-cell" :class="{'is-dimension':type==='dimension','is-invalid':isInvalid,'is-compact-color':compact&&type==='color'}" @click.stop>
  <GeometryValueInput v-if="dimensionInput" :label="label" :reference="modelValue" :resolved="resolved"
    :candidates="candidates" :readonly="readonly" :invalid="isInvalid" :open="open"
    @pick="open=true" @select="$emit('update:modelValue',$event)"/>
  <Button v-else size="sm" intent="action" treatment="transparent" type="button" class="token-value-trigger" :aria-label="label??'Choose token reference'" :aria-description="triggerDescription" aria-haspopup="dialog" :aria-expanded="open" :aria-invalid="isInvalid||undefined" :title="compact?triggerDescription:modelValue||statusLabel" :disabled="readonly" @click="open=true">
   <Swatch v-if="type==='color'&&swatch" :hex="swatch.hex" :alpha="swatch.alpha" size="sm" :interactive="false"/>
   <span class="token-resolved-value" :class="{'token-dimension-value':type==='dimension'}">{{displayValue}}</span>
   <span v-if="modelValue" class="token-reference-label" aria-hidden="true">{{shortReference}}</span>
   <template v-if="compact&&type==='color'" #trailing-slot><img :src="selectorIcon" alt=""/></template>
  </Button>
  <div v-if="!compact||type!=='color'" class="token-value-meta">
   <span v-if="isInvalid||status==='overridden'" :data-status="isInvalid?'invalid':status" :title="statusLabel">{{statusLabel}}</span>
   <TokenPath v-if="modelValue" :path="modelValue" label="⋯"/>
   <Button v-if="resettable&&!readonly" size="sm" intent="action" treatment="transparent" type="button" aria-label="Reset local override" :title="resetLabel??'Reset to inherited value'" @click="$emit('reset')">{{resetLabel??'Reset'}}</Button>
  </div>
  <slot/>
  <ReferencePicker v-if="open" :candidates="typeof candidates==='function'?candidates():candidates" :model-value="modelValue" :resolved="resolved" :value-type="type" :mode="mode" :palette-reference="paletteReference" :clearable="clearable" :resettable="resettable" :validate="validate" @select="$emit('update:modelValue',$event)" @clear="$emit('clear')" @reset="$emit('reset')" @close="open=false"/>
 </div>
</template>
<script setup lang="ts">
import {Button,Swatch} from '@alma-tokens/ds-vue';
import selectorIcon from '../../../../assets/navigation/tokenSelector.svg';
import {computed,ref} from 'vue';
import ReferencePicker from './ReferencePicker.vue';
import GeometryValueInput from './GeometryValueInput.vue';
import TokenPath from './TokenPath.vue';
import {isMetaColor,metaChannel} from '../../metaColors';
import {colorSwatchValue,formatTokenValue,type ReferenceCandidate,type EditorTokenType,type EditorValueStatus} from '../../tokenAuthoring';
const props=defineProps<{dimensionInput?:boolean;modelValue?:string;candidates:readonly ReferenceCandidate[]|(()=>readonly ReferenceCandidate[]);resolved?:unknown;paletteReference?:string;type?:EditorTokenType;mode?:string;status?:EditorValueStatus;label?:string;unit?:string;invalid?:boolean;compact?:boolean;readonly?:boolean;resettable?:boolean;resetLabel?:string;clearable?:boolean;validate?:(path:string)=>string|undefined}>();
defineEmits<{'update:modelValue':[value:string];reset:[];clear:[]}>();
const open=ref(false),swatch=computed(()=>colorSwatchValue(props.resolved));
const isInvalid=computed(()=>props.invalid||props.status==='invalid');
const statusLabel=computed(()=>isInvalid.value?'Invalid reference':({direct:'Direct value',reference:'Linked',inherited:'Inherited',overridden:'Override',invalid:'Invalid reference',generated:'Generated · read only'}[props.status??'reference']));
const displayValue=computed(()=>swatch.value?swatch.value.hex+(swatch.value.alpha===1?'':` · ${Number((swatch.value.alpha*100).toFixed(2))}%`):formatTokenValue(props.resolved,props.unit));
const shortReference=computed(()=>props.modelValue&&isMetaColor(props.modelValue)?metaChannel(props.modelValue,'color'):props.modelValue?.split('/').slice(-2).join('/'));
const triggerDescription=computed(()=>[displayValue.value,props.modelValue,statusLabel.value].filter(Boolean).join(' · '));
</script>
<style scoped lang="scss">
@use "../../../../../../../packages/tokens/scss/prefix" as *;

@use '../../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss' as *;
@use '../../../../../../../packages/tokens/scss/foundation/typography/metrics.scss' as type;
.token-reference-cell {container:token-reference / inline-size;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:$spacing-3;}
.token-reference-cell .token-value-trigger {grid-column:1;min-height:32px;padding-inline:$spacing-4;}
.token-reference-cell .token-value-trigger :deep(.#{$prefix}-button__label) {display:flex;align-items:center;gap:$spacing-4;width:100%;min-width:0;white-space:nowrap;}
.token-reference-cell .token-value-trigger .token-resolved-value {flex:0 0 auto;font-variant-numeric:tabular-nums;overflow:visible;white-space:nowrap;color:var(--workspace-text,var(--#{$prefix}-color-text-primary-fg));}
.token-reference-cell .token-reference-label {flex:1 1 auto;color:var(--workspace-muted,var(--#{$prefix}-color-text-secondary-fg));font-size:11px;overflow-wrap:normal;}
.token-reference-cell .token-value-meta {grid-column:2;grid-row:1;display:flex;flex-wrap:nowrap;gap:$spacing-3;}
.token-reference-cell .token-value-meta>.compact-token-path {display:inline-flex;}
.token-reference-cell .token-value-meta>[data-status] {font-size:10px;}
.token-reference-cell .token-value-meta>[data-status]::before {content:none;}
.token-reference-cell .token-value-meta :deep(.#{$prefix}-button) {min-width:0;padding-inline:$spacing-3;}
.token-reference-cell>:not(.token-value-trigger):not(.token-value-meta) {grid-column:1/-1;}
.token-reference-cell.is-invalid .token-resolved-value {color:var(--#{$prefix}-color-text-error-fg);}
@container token-reference (max-width:239px) {
 .token-reference-cell .token-value-trigger {grid-column:1/-1;}
 .token-reference-cell .token-value-meta {grid-column:1/-1;grid-row:2;justify-self:end;}
}
.token-reference-cell.is-compact-color {
  grid-template-columns: minmax(0,1fr);
  gap: 0;
  width: 100%;
  min-width: 0;
}
.is-compact-color .token-value-trigger.#{$prefix}-button {
  grid-column: 1/-1;
  width: 100%;
  height: var(--#{$prefix}-sizing-size-5);
  min-height: var(--#{$prefix}-sizing-size-5);
  padding: 0 $spacing-3 0 $spacing-4;
  gap: $spacing-4;
  border: 0;
  border-radius: $spacing-4;
  background: var(--workspace-hover);
  color: var(--workspace-text);
  box-shadow: none;
  font-size: type.$font-size-2;
  line-height: type.$line-height-2;
}
.is-compact-color .token-value-trigger :deep(.#{$prefix}-button__label) {
  flex: 1;
  width: auto;
  min-width: 0;
  gap: $spacing-4;
}
.is-compact-color .token-value-trigger :deep(.#{$prefix}-button__slot) {
  flex: none;
  width: $spacing-5;
  height: $spacing-7;
}
.is-compact-color .token-value-trigger :deep(.#{$prefix}-swatch) {
  flex: none;
  width: $spacing-6 + $spacing-1;
  height: $spacing-6 + $spacing-1;
  border-radius: $spacing-2;
}
.is-compact-color .token-value-trigger:has(.token-reference-label) .token-resolved-value { display: none; }
.is-compact-color .token-value-trigger .token-reference-label {
  color: var(--workspace-text);
  font-size: type.$font-size-2;
  line-height: type.$line-height-2;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.is-compact-color.is-invalid .token-value-trigger .token-reference-label { color: var(--#{$prefix}-color-text-error-fg); }
</style>
