<script setup lang="ts">
import { computed } from 'vue'
import { Select, useSelect, type ListCollection } from '@ark-ui/vue/select'
import type { SelectOption } from './Select.vue'

// Ark 5.39.3's RootProvider declares both presence transitions. Its Root
// emits enterComplete without declaring it when an opening animation ends.
const props = defineProps<{ collection: ListCollection<SelectOption>; disabled?: boolean }>()
const model = defineModel<string>({ required: true })
const emit = defineEmits<{ openChange: [open: boolean] }>()
const api = useSelect<SelectOption>(computed(() => ({
  collection: props.collection,
  disabled: props.disabled,
  modelValue: [model.value],
  onValueChange: ({ value }) => { model.value = value[0] ?? model.value },
  onOpenChange: ({ open }) => emit('openChange', open),
})))
</script>

<template>
  <Select.RootProvider :value="api" lazy-mount unmount-on-exit>
    <slot />
  </Select.RootProvider>
</template>
