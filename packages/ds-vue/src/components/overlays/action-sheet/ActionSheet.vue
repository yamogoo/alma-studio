<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { nextTick, watch } from 'vue'
import { Dialog } from '@ark-ui/vue/dialog'
import IconButton from '../../actions/icon-button/IconButton.vue'
import ActionSheetHeader from './ActionSheetHeader.vue'

const open = defineModel<boolean>('open', { default: false })
const props = defineProps<{ title: string; closeLabel?: string; returnFocus?: HTMLElement }>()
defineSlots<{ default(): unknown }>()
let previousFocus: HTMLElement | undefined
watch(open, async (isOpen, wasOpen) => {
  if (isOpen) {
    previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : undefined
  } else if (wasOpen) {
    await nextTick()
    const target = props.returnFocus ?? previousFocus
    if (target?.isConnected) target.focus({ preventScroll: true })
  }
})
</script>

<template>
  <Dialog.Root
    v-model:open="open"
    :modal="false"
    :trap-focus="false"
    :prevent-scroll="false"
    :close-on-interact-outside="false"
    lazy-mount
    unmount-on-exit
  >
    <Dialog.Positioner :class="`${dsPrefix}-action-sheet__positioner`">
      <Dialog.Content
        :class="`${dsPrefix}-action-sheet`"
        :aria-describedby="undefined"
        :aria-hidden="!open || undefined"
        :inert="!open"
      >
        <ActionSheetHeader>
          <template #title><Dialog.Title :class="`${dsPrefix}-action-sheet__title`">{{ title }}</Dialog.Title></template>
          <template #close>
            <Dialog.CloseTrigger as-child>
              <IconButton name="close" :label="closeLabel ?? 'Close panel'" />
            </Dialog.CloseTrigger>
          </template>
        </ActionSheetHeader>
        <div :class="`${dsPrefix}-action-sheet__body`"><slot /></div>
      </Dialog.Content>
    </Dialog.Positioner>
  </Dialog.Root>
</template>
