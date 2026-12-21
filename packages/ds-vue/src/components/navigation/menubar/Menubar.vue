<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { ref } from 'vue'
import Menu from '../../overlays/menu/Menu.vue'
import Button from '../../actions/button/Button.vue'
import type { MenuItem } from '../../overlays/menu/menu'

export interface MenubarGroup { id: string; label: string; items: readonly MenuItem[] }
const props = defineProps<{ label: string; groups: readonly MenubarGroup[] }>()
defineEmits<{ select: [item: MenuItem, group: MenubarGroup] }>()
const active = ref(0)
const open = ref<string>()
const root = ref<HTMLElement>()

function navigate(event: KeyboardEvent, index: number) {
  const rtl = root.value && getComputedStyle(root.value).direction === 'rtl'
  const increment = event.key === 'ArrowRight' ? (rtl ? -1 : 1) : (rtl ? 1 : -1)
  const count = props.groups.length
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? count - 1 : (index + count + increment) % count
  event.preventDefault()
  active.value = next
  if (open.value) open.value = props.groups[next]?.id
  root.value?.querySelectorAll<HTMLElement>('[role="menuitem"]')[next]?.focus()
}
function bindRoot(element: unknown) {
  root.value = (element as { $el?: HTMLElement } | null)?.$el as typeof root.value
}
</script>

<template>
  <ark.div :ref="bindRoot" :class="`${dsPrefix}-menubar`" role="menubar" :aria-label="label">
    <Menu
      v-for="(group, index) in groups" :key="group.id" :label="group.label" :items="group.items"
      align="start" :open="open === group.id" @update:open="open = $event ? group.id : open === group.id ? undefined : open"
      @select="$emit('select', $event, group)"
    >
      <template #trigger>
        <Button
          role="menuitem" :tabindex="index === active ? 0 : -1" size="md" intent="action" treatment="transparent"
          @focus="active = index"
          @keydown.left.right="navigate($event, index)" @keydown.home.end="navigate($event, index)"
        >{{ group.label }}</Button>
      </template>
    </Menu>
  </ark.div>
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-menubar {
  display: flex;
  flex-wrap: wrap;
  width: fit-content;
  gap: var(--#{$prefix}-sizing-spacing-2);
  padding: var(--#{$prefix}-sizing-spacing-3);
  border: var(--#{$prefix}-sizing-strokewidth-2) solid var(--#{$prefix}-color-panel-border);
  border-radius: var(--#{$prefix}-sizing-radius-control);
}
.#{$prefix}-menubar :deep(.#{$prefix}-button[role='menuitem']) {
  --#{$prefix}-button-surface-height: var(--#{$prefix}-sizing-size-5);
  --#{$prefix}-button-surface-padding-inline: var(--#{$prefix}-sizing-spacing-6);
  --#{$prefix}-button-surface-radius: var(--#{$prefix}-sizing-radius-small);
}
</style>
