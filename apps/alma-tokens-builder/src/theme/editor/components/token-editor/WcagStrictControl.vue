<template>
  <div class="wcag-strict-control" :title="store.isContrastAppearance?'Generated contrast appearances always use AAA.':'Strict foreground correction. Off still checks AA contrast.'">
    <span>WCAG strict</span>
    <SegmentedControl :model-value="store.strictMode" :items="options" size="md" label="WCAG strict mode" @update:model-value="select"/>
  </div>
</template>
<script setup lang="ts">
import {computed} from 'vue';
import {SegmentedControl} from '@alma-tokens/ds-vue';
import {useThemeBuilderStore} from '../../store';
const store=useThemeBuilderStore();
const options=computed(()=>[{value:'off',label:'Off'},{value:'AA',label:'AA'},{value:'AAA',label:'AAA'}].map(option=>({...option,disabled:store.isContrastAppearance})));
function select(value:string){
  if(store.isContrastAppearance)return;
 if(value!=='off'&&value!=='AA'&&value!=='AAA'||store.strictMode===value)return;
  store.editTokens(()=>{store.config.themes.strictContrast=value;});
}
</script>
<style scoped lang="scss">
@use "../../../../../../../packages/tokens/scss/prefix" as *;
.wcag-strict-control {
  display: flex; flex: none; align-items: center; gap: 6px; color: var(--workspace-muted); font-size: 12px;
  :deep(.#{$prefix}-segmented-control) { flex-wrap: nowrap; height: 32px; padding: 2px; background: var(--workspace-control); }
  :deep(.#{$prefix}-segmented-control__item) { min-height: 28px; height: 28px; padding-inline: 9px; font-size: 13px; }
  :deep(.#{$prefix}-segmented-control__indicator) { background: var(--workspace-bg); }
}
</style>
