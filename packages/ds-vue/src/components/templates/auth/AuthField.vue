<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { useId } from 'vue'
import Text from '../../data-display/text/Text.vue'
import PasswordInput from '../../forms/password-input/PasswordInput.vue'
import TextInput from '../../forms/text-input/TextInput.vue'

defineOptions({ inheritAttrs: false })
withDefaults(defineProps<{
  label: string
  type?: 'text' | 'email' | 'password'
  showPasswordLabel?: string
  hidePasswordLabel?: string
  hint?: string
  showHint?: boolean
  error?: string
}>(), {
  type: 'text',
  showHint: true,
  showPasswordLabel: 'Show password',
  hidePasswordLabel: 'Hide password',
})
const fieldId = useId()
const messageId = useId()
</script>

<template>
  <ark.div :class="`${dsPrefix}-auth-field`">
    <Text as="label" variant="label-sm" color="tertiary" :for="fieldId">{{ label }}</Text>
    <PasswordInput
      v-if="type === 'password'"
      v-bind="$attrs"
      :id="fieldId"
      :show-label="showPasswordLabel"
      :hide-label="hidePasswordLabel"
      :invalid="!!error"
      :aria-describedby="error || hint ? messageId : undefined"
    />
    <TextInput
      v-else
      v-bind="$attrs"
      :id="fieldId"
      :type="type"
      :invalid="!!error"
      :aria-describedby="error || hint ? messageId : undefined"
    />
    <Text v-if="error || hint" :id="messageId" as="small" variant="caption-md" :color="error ? 'error' : 'secondary'" :class="{ [`${dsPrefix}-sr-only`]: !error && !showHint }">
      {{ error || hint }}
    </Text>
  </ark.div>
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-auth-field {
  display: grid;
  gap: var(--#{$prefix}-sizing-archetype-control-sm-paddingblock);
  min-inline-size: 0;
}
</style>
