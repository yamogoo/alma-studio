<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import IconButton from '../../actions/icon-button/IconButton.vue'
import UndoIcon from '../../../icons/glyphs/UndoIcon.vue'
import RedoIcon from '../../../icons/glyphs/RedoIcon.vue'

withDefaults(defineProps<{
  canUndo?: boolean
  canRedo?: boolean
  undoAriaLabel?: string
  redoAriaLabel?: string
  label?: string
  size?: 'sm' | 'md' | 'lg'
}>(), { undoAriaLabel: 'Undo', redoAriaLabel: 'Redo', label: 'History actions', size: 'md' })
defineEmits<{ undo: []; redo: [] }>()
</script>

<template>
  <ark.div :class="`${dsPrefix}-history-panel`" role="group" :aria-label="label" :data-size="size">
    <IconButton :size="size" :label="undoAriaLabel" :disabled="!canUndo" @click="$emit('undo')"><UndoIcon aria-hidden="true" /></IconButton>
    <IconButton :size="size" :label="redoAriaLabel" :disabled="!canRedo" @click="$emit('redo')"><RedoIcon aria-hidden="true" /></IconButton>
  </ark.div>
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-history-panel { display: inline-flex; align-items: center; gap: var(--#{$prefix}-sizing-spacing-2); }
.#{$prefix}-history-panel[data-size='sm'] { --history-icon-size: var(--#{$prefix}-sizing-archetype-icon-sm-size); }
.#{$prefix}-history-panel[data-size='md'] { --history-icon-size: var(--#{$prefix}-sizing-archetype-icon-md-size); }
.#{$prefix}-history-panel[data-size='lg'] { --history-icon-size: var(--#{$prefix}-sizing-archetype-icon-lg-size); }
.#{$prefix}-history-panel :deep(svg) {
  inline-size: max(var(--history-icon-size), var(--#{$prefix}-button-icon-size));
  block-size: max(var(--history-icon-size), var(--#{$prefix}-button-icon-size));
}
</style>
