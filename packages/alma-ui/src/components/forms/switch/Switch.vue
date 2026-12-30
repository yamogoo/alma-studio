<script setup lang="ts">
import { ref, watch } from 'vue'
import { Switch } from '@ark-ui/vue/switch'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import type { RadiusStrategy } from '../../../contracts/control'
import { useSelectionMotion } from '../../../composables/motion'

const model = defineModel<boolean>({ default: false })
defineProps<{ label: string; disabled?: boolean; radiusStrategy?: RadiusStrategy }>()
const thumb = ref<HTMLElement>()
const move = useSelectionMotion(['transform'])
watch(model, checked => {
  const el = thumb.value
  if (el) move(el, () => el.toggleAttribute('data-selected', checked))
})
</script>
<template>
  <Switch.Root v-model:checked="model" :disabled="disabled" :class="`${dsPrefix}-switch`">
    <Switch.Control :data-radius-strategy="radiusStrategy" :class="`${dsPrefix}-switch__control`">
      <Switch.Thumb as-child>
        <span ref="thumb" :class="`${dsPrefix}-switch__thumb`" :data-selected="model || undefined" />
      </Switch.Thumb>
    </Switch.Control>
    <Switch.Label>{{ label }}</Switch.Label>
    <Switch.HiddenInput role="switch" :aria-checked="model" />
  </Switch.Root>
</template>
