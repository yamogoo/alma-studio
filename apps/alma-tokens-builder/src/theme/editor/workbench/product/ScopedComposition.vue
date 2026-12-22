<script setup lang="ts">
import {computed} from 'vue';
import {Button,dsPrefix} from '@alma-tokens/ds-vue';
import CompositionPreview from './CompositionPreview.vue';
import {productCatalog} from './axes';
import {mergeLayer} from './contracts/model';
import {resolve} from './contracts/resolve';
import {scopeInput,scopeAttrs} from './contracts/scopeContext';
import {exampleItem} from './contracts/scopeExample';
import type {ScopeDelivery} from './contracts/scopeDelivery';

const props=defineProps<{delivery:ScopeDelivery}>();
const tree=computed(()=>{
 const {itemId,definitionId,product,data}=props.delivery;
 return resolve(product,{catalog:productCatalog,dimensions:{},variants:{}},definitionId,{},props.delivery.specimen?undefined:scopeInput(data,itemId));
});
const definitions=computed(()=>mergeLayer(props.delivery.product).definitions);
const css=(role:string)=>'var(--'+dsPrefix+'-color-'+role+')';
</script>
<template>
 <div class="scope-output" :style="delivery.specimen?undefined:delivery.data.seeds"
   :data-theme="delivery.specimen?.theme" :data-density="delivery.specimen?.density" :data-platform="delivery.specimen?.platform" >
  <CompositionPreview :durations="delivery.durations" :tree="tree" :definitions="definitions" :item-id="delivery.itemId">
  <div v-if="delivery.itemId===exampleItem" class="scope-samples" v-bind="scopeAttrs(tree,tree.rootThemes)">
   <Button intent="accent" treatment="solid" prominence="high">Action</Button>
   <span data-sample="indicator" :style="{background:css('indicator-bg')}">Indicator</span>
   <span data-sample="highlight" :style="{background:css('highlight-bg')}">Highlight</span>
   <span data-sample="reference" :style="{background:css('role-accent-500')}">accent/500</span>
  </div>
  </CompositionPreview>
 </div>
</template>
<style scoped>
.scope-output[data-theme] :deep(.composition-preview){justify-items:center;min-height:240px;overflow:visible}
.scope-output {min-width:0;overflow:auto}
.scope-samples{display:flex;align-items:center;flex-wrap:wrap;gap:12px;padding:16px}
.scope-samples span{border-radius:6px;padding:8px}
.scope-output :deep([data-theme-path]){min-width:0}
.scope-output :deep([data-theme-path] > figure){margin-block:10px}
</style>
