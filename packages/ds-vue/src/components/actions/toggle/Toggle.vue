<script setup lang="ts">
import { getCurrentInstance } from 'vue'
import { useAlmaTheme } from '../../../composables/useAlmaTheme'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import { Toggle as ArkToggle } from '@ark-ui/vue/toggle'
import Button from '../button/Button.vue'
import type { ButtonContract } from '../../../contracts/button'
const pressed = defineModel<boolean>({ default: false })
const { theme } = useAlmaTheme()
const instance = getCurrentInstance()!
const implicit = (key: 'intent' | 'treatment') =>
  theme.value.overrides.controlSurface?.revision === 51 && instance.vnode.props?.[key] === undefined
withDefaults(defineProps<Pick<ButtonContract, 'size' | 'intent' | 'treatment' | 'disabled' | 'radiusStrategy'>>(), { intent: 'action', treatment: 'transparent', size: 'sm' })
</script>

<template>
  <ArkToggle.Root v-model:pressed="pressed" :disabled="disabled" as-child>
    <Button :class="dsPrefix + '-toggle'" :pressed="pressed" :size="size" :intent="implicit('intent') ? undefined : intent"
      :treatment="implicit('treatment') ? undefined : treatment" :disabled="disabled" :radius-strategy="radiusStrategy"><slot /></Button>
  </ArkToggle.Root>
</template>
