<script setup lang="ts">
import { ref } from 'vue'
import type { CompositionIntent } from '@alma-tokens/tokens/recipe-facets'
import { provideTree, treeStep } from './tree'

const props = withDefaults(defineProps<{
  label: string
  selectedValue?: string | null
  defaultSelectedValue?: string
  inlineDensity?: 'compact' | 'default' | 'comfortable'
  guides?: boolean
  compositionIntent?: CompositionIntent
}>(), { inlineDensity:'default', guides:true })
const emit = defineEmits<{ 'update:selectedValue':[value:string]; activate:[value:string] }>()
const root = ref<HTMLElement>()
const local = ref(props.defaultSelectedValue ?? null)
const navigate = provideTree(root, () => props.selectedValue === undefined ? local.value : props.selectedValue,
  value => {
    if (props.selectedValue === undefined) local.value = value
    emit('update:selectedValue',value)
  }, value => emit('activate',value))
</script>

<template>
  <div ref="root" role="tree" :aria-label="label" :data-inline-density="inlineDensity"
    :data-tree-guides="guides" :data-composition-intent="compositionIntent"
    :style="{ '--_tree-step':treeStep(inlineDensity) }" @keydown="navigate"><slot /></div>
</template>

<style scoped lang="scss">
[role='tree'] {
  min-inline-size: 0;
  isolation: isolate;
}
</style>
