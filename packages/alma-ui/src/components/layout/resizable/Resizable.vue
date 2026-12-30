<script setup lang="ts">
import { ResizablePanelGroup, ResizablePanel, ResizableHandle } from './ResizablePanelGroup'

withDefaults(defineProps<{
  label: string
  orientation?: 'horizontal' | 'vertical'
  firstMin?: number
  secondMin?: number
  withHandle?: boolean
  disabled?: boolean
}>(), { orientation: 'horizontal', firstMin: 15, secondMin: 15 })
const size = defineModel<number[]>('size')
</script>

<template>
  <ResizablePanelGroup v-model:size="size" :orientation="orientation" :disabled="disabled">
    <ResizablePanel :min-size="firstMin"><slot name="first" /></ResizablePanel>
    <ResizableHandle :label="label" :with-handle="withHandle">
      <template v-if="$slots.handle" #default><slot name="handle" /></template>
    </ResizableHandle>
    <ResizablePanel :min-size="secondMin"><slot name="second" /></ResizablePanel>
  </ResizablePanelGroup>
</template>
