<template>
 <section v-if="node.children.length" class="reference-tree-branch"><AccordionSection :title="node.label" :expanded="searching||open" size="sm" spacing="none" :content-padding="false" @update:expanded="open=$event"><template #actions><AxisReferenceAction :target-path="node.id"/></template>
  <template v-if="open||searching"><ReferenceTree v-for="child in node.children" :key="child.id" :node="child" :searching="searching"/></template>
 </AccordionSection></section>
 <TokenRow v-else :path="node.id" :name="node.label" :type="node.token?.type==='color'?'color':'dimension'" :comparison="node.token?.type==='color'" :resolved="catalog.resolved(node.id,'light')" @inspect="inspected=true">
  <TokenReferenceField v-if="node.token?.type==='color'" :model-value="node.token.references.light" :target="node.id" :options="paletteOptions" mode="light" :status="appearanceIsOverridden(store.config,node.id,'light')?'overridden':'inherited'" :readonly="node.token.writable===false" :resettable="appearanceIsOverridden(store.config,node.id,'light')" @update:model-value="write('light',$event)" @reset="resetAppearanceReference(store.config,node.id,'light')"/>
  <template v-else><ReferenceTokenCell v-for="(reference,mode) in node.token?.references??{}" :key="mode" :model-value="reference" :resolved="catalog.resolved(node.id,String(mode).replace('density:',''))" :mode="String(mode)" type="dimension" status="generated" :candidates="[]" readonly/></template>
  <template v-if="node.token?.type==='color'" #dark><TokenReferenceField :model-value="node.token.references.dark" :target="node.id" :options="paletteOptions" mode="dark" :status="appearanceIsOverridden(store.config,node.id,'dark')?'overridden':'inherited'" :readonly="node.token.writable===false" :resettable="appearanceIsOverridden(store.config,node.id,'dark')" @update:model-value="write('dark',$event)" @reset="resetAppearanceReference(store.config,node.id,'dark')"/></template>
 </TokenRow>
 <DependencyInspector v-if="inspected" :path="node.id" :mode="node.token?.type==='color'?'light':store.config.axes!.selection.density" @close="inspected=false"/>
</template>
<script setup lang="ts">
import{AccordionSection}from '@alma-tokens/ds-vue';
import {computed,ref} from 'vue';
import type {AxisNode,ReferenceLeaf} from '../axis-tree';
import AxisReferenceAction from './AxisReferenceAction.vue';
import TokenRow from './token-editor/TokenRow.vue';import TokenReferenceField from './token-editor/TokenReferenceField.vue';import ReferenceTokenCell from './token-editor/ReferenceTokenCell.vue';import DependencyInspector from './token-editor/DependencyInspector.vue';
import {useThemeBuilderStore} from '../store';import {useTokenAuthoring} from '../use-token-authoring';import {appearancePath} from '../token-architecture';import {appearanceIsOverridden,writeAppearanceReference,resetAppearanceReference} from '../token-authoring-mutations';
const props=defineProps<{node:AxisNode<ReferenceLeaf>;searching:boolean}>(),open=ref(false),inspected=ref(false),store=useThemeBuilderStore(),catalog=useTokenAuthoring();
const paletteOptions=computed(()=>[...new Set([...store.generated.colorRoles,...store.generated.colors].map(t=>t.name))].map(value=>({value,label:value})));
function write(mode:'light'|'dark',reference:string){if(props.node.token?.writable===false||catalog.problem(props.node.id,reference,mode))return;const token=store.generated.canonicalTheme.find(token=>appearancePath(token)===props.node.id);if(token)writeAppearanceReference(store.config,token,mode,reference)}
</script>
<style lang="scss" scoped>
@use '../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss' as *;
.reference-tree-branch{margin-block:$spacing-4;margin-inline-start:$spacing-5}
</style>
