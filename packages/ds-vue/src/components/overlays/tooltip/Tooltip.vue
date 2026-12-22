<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { Tooltip } from '@ark-ui/vue/tooltip'
import { computed, onBeforeUnmount, onMounted, useId, type CSSProperties } from 'vue'
import { useScopedTeleport } from '../../../composables/useScopedTeleport'
import { useAlmaTheme } from '../../../composables/useAlmaTheme'
import type { TooltipSize } from '../../../contracts/visual'

const { components } = useAlmaTheme()
const teleportTarget = useScopedTeleport()

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    text?: string
    size?: TooltipSize
    placement?: 'top' | 'bottom' | 'bottom-end'
    contentClass?: string
    openOnClick?: boolean
    gutter?: number
    bubbleId?: string
    contentStyle?: CSSProperties
  }>(),
  { placement: 'top', text: undefined, contentClass: undefined, openOnClick: false, gutter: 8 },
)
const open = defineModel<boolean>('open', { default: false })
defineSlots<{ default(): unknown; content?(): unknown }>()
const id = useId()
const ids = computed(() => ({ trigger: `${id}-trigger`, content: props.bubbleId ?? `${id}-content` }))
function dismissOutside(event: MouseEvent) {
  if (!open.value) return
  const path = event.composedPath()
  if (
    ![ids.value.trigger, ids.value.content].some((id) => {
      const element = document.getElementById(id)
      return element && path.includes(element)
    })
  )
    open.value = false
}
function toggle() {
  if (props.openOnClick) open.value = !open.value
}
onMounted(() => document.addEventListener('click', dismissOutside, true))
onBeforeUnmount(() => document.removeEventListener('click', dismissOutside, true))
</script>
<template>
  <Tooltip.Root
    v-model:open="open"
    :ids="ids"
    :positioning="{ placement, gutter }"
    :close-on-click="!openOnClick"
    :close-on-pointer-down="!openOnClick"
    interactive
    lazy-mount
    unmount-on-exit
  >
    <Tooltip.Trigger as-child @click="toggle"><slot /></Tooltip.Trigger>
    <Teleport :to="teleportTarget">
      <Tooltip.Positioner :class="`${dsPrefix}-tooltip__positioner`">
        <Tooltip.Content
          :class="[`${dsPrefix}-tooltip`, contentClass, $attrs.class]"
          :data-size="size ?? components.Tooltip.size"
          :style="contentStyle"
        >
          <slot name="content">{{ text }}</slot>
        </Tooltip.Content>
      </Tooltip.Positioner>
    </Teleport>
  </Tooltip.Root>
</template>
