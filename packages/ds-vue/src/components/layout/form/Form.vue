<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

const props = withDefaults(defineProps<{
  layout?: 'stack' | 'pair'
  label?: string
  native?: boolean
  busy?: boolean
  disabled?: boolean
}>(), { layout: 'stack' })
const emit = defineEmits<{ submit: [event: SubmitEvent] }>()
function submit(event: SubmitEvent) {
  if (!props.disabled && !props.busy) emit('submit', event)
}
</script>
<template>
  <form v-if="native" :class="dsPrefix + '-native-form'" :aria-label="label" :aria-busy="busy || undefined" method="post" @submit.prevent="submit">
    <fieldset :disabled="disabled || busy"><slot /></fieldset>
  </form>
  <ark.div v-else :class="dsPrefix + '-form'" :data-layout="layout" :role="label ? 'group' : undefined" :aria-label="label"><slot /></ark.div>
</template>
<style scoped lang="scss">
@use "../../../../../tokens/scss/prefix" as *;
.#{$prefix}-form { display: grid; gap: var(--#{$prefix}-sizing-spacing-7); min-inline-size: 0; }
.#{$prefix}-form[data-layout='pair'] { grid-template-columns: repeat(auto-fit, minmax(min(100%, var(--#{$prefix}-sizing-form-column)), 1fr)); }
.#{$prefix}-native-form { min-inline-size: 0; inline-size: 100%; margin: 0; }
.#{$prefix}-native-form > fieldset { min-inline-size: 0; display: grid; justify-items: center; margin: 0; padding: 0; border: 0; }
</style>
