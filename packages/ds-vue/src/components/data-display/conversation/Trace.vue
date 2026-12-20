<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import Collapsible from '../collapsible/Collapsible.vue'
import Text from '../text/Text.vue'
import Link from '../link/Link.vue'
export interface TraceStep {
  id: string
  title: string
  detail?: string
  status?: 'pending' | 'running' | 'complete' | 'error'
  links?: readonly { label: string; href: string }[]
}
withDefaults(defineProps<{ steps: readonly TraceStep[]; statusLabels?: Record<NonNullable<TraceStep['status']>, string> }>(), {
  statusLabels: () => ({ pending: 'Pending', running: 'Running', complete: 'Complete', error: 'Error' }),
})
</script>

<template>
  <ark.ol :class="`${dsPrefix}-trace`">
    <li v-for="step in steps" :key="step.id">
      <Collapsible v-if="step.detail || step.links?.length" :label="step.title">
        <template #trigger="{ open }">
          <button type="button" :class="`${dsPrefix}-trace__trigger`">
            <span aria-hidden="true">{{ open ? '−' : '+' }}</span>
            <Text variant="label-md">{{ step.title }}</Text>
          </button>
        </template>
        <div :class="`${dsPrefix}-trace__details`">
          <Text v-if="step.detail" color="secondary">{{ step.detail }}</Text>
          <ul v-if="step.links?.length">
            <li v-for="link in step.links" :key="link.href"><Link :href="link.href">{{ link.label }}</Link></li>
          </ul>
        </div>
      </Collapsible>
      <Text v-else variant="label-md">{{ step.title }}</Text>
      <Text v-if="step.status" :color="step.status === 'error' ? 'error' : step.status === 'complete' ? 'success' : 'secondary'" variant="caption-md">{{ statusLabels[step.status] }}</Text>
    </li>
  </ark.ol>
</template>

<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-trace { display: grid; gap: var(--#{$prefix}-sizing-spacing-3); margin: 0; padding-inline-start: var(--#{$prefix}-sizing-spacing-8); }
.#{$prefix}-trace > li > :last-child { margin-inline-start: var(--#{$prefix}-sizing-spacing-3); }
.#{$prefix}-trace__trigger {
  display: inline-flex;
  align-items: center;
  gap: var(--#{$prefix}-sizing-spacing-3);
  padding: var(--#{$prefix}-sizing-spacing-2);
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
}
.#{$prefix}-trace__details { padding: var(--#{$prefix}-sizing-spacing-3); border-inline-start: var(--#{$prefix}-sizing-archetype-separator-default-borderwidth) solid var(--#{$prefix}-color-separator-strong-border); }
</style>
