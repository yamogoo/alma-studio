<script setup lang="ts">
import Stack from '../stack/Stack.vue'
import { useField } from '@ark-ui/vue/field'
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { provide, toRef, useId } from 'vue'
import { fieldLabelKey } from './context'
const props = defineProps<{ label?: string }>()
defineSlots<{
  /** Control and supporting content under the label, such as an Input or a Button. */
  default?(): unknown
}>()
const id = useId()
const field = useField({ ids: { label: id } })
provide(fieldLabelKey, toRef(props, 'label'))
</script>
<template>
  <ark.div v-bind="field.getRootProps()" :class="`${dsPrefix}-field`" role="group" :aria-labelledby="label ? id : undefined">
    <ark.span v-if="label" v-bind="field.getLabelProps()" :id="id" :class="`${dsPrefix}-field__label`">{{ label }}</ark.span>
    <Stack v-if="!label" gap="sm"><slot /></Stack>
    <div v-else :class="`${dsPrefix}-field__control`"><slot /></div>
  </ark.div>
</template>
