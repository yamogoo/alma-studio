<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import Button from '../../actions/button/Button.vue'
import Text from '../../data-display/text/Text.vue'

withDefaults(defineProps<{
  title: string
  description?: string
  size?: 'md' | 'lg'
  actionLabel?: string
  actionDisabled?: boolean
  secondaryActionLabel?: string
  secondaryActionDisabled?: boolean
}>(), { size: 'md' })
defineEmits<{ action: []; 'secondary-action': [] }>()
</script>

<template>
  <ark.section :class="`${dsPrefix}-empty-state`" :data-size="size" :aria-label="title">
    <slot name="illustration" />
    <Text as="h2" :variant="size === 'lg' ? 'title-md' : 'title-sm'">{{ title }}</Text>
    <Text v-if="description || $slots.default" as="p" variant="body-md" :class="`${dsPrefix}-empty-state__description`">
      <slot>{{ description }}</slot>
    </Text>
    <div v-if="actionLabel || secondaryActionLabel || $slots.actions" :class="`${dsPrefix}-empty-state__actions`">
      <slot name="actions">
        <Button v-if="secondaryActionLabel" :size="size" intent="action" treatment="transparent" :disabled="secondaryActionDisabled" @click="$emit('secondary-action')">{{ secondaryActionLabel }}</Button>
        <Button v-if="actionLabel" :size="size" intent="action" treatment="solid" :disabled="actionDisabled" @click="$emit('action')">
          <template v-if="$slots.icon" #leading-slot><slot name="icon" /></template>
          {{ actionLabel }}
        </Button>
      </slot>
    </div>
  </ark.section>
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-empty-state { border-radius: var(--#{$prefix}-sizing-radius-container); display: grid; justify-items: center; text-align: center; gap: var(--#{$prefix}-sizing-spacing-8); }
.#{$prefix}-empty-state[data-size='md'] { padding: var(--#{$prefix}-sizing-spacing-9); }
.#{$prefix}-empty-state[data-size='lg'] { padding: var(--#{$prefix}-sizing-size-control); }
.#{$prefix}-empty-state h2, .#{$prefix}-empty-state p { margin: 0; }
.#{$prefix}-empty-state__description { color: var(--#{$prefix}-color-text-secondary-fg); }
.#{$prefix}-empty-state__actions { display: flex; justify-content: center; flex-wrap: wrap; gap: var(--#{$prefix}-sizing-spacing-6); }
</style>
