<script setup lang="ts">
import Stack from '../stack/Stack.vue'
import Text from '../../data-display/text/Text.vue'

defineProps<{ title?: string; description?: string; truncate?: boolean; supportingSize?: 'sm' | 'md' }>()
</script>

<template>
  <Stack :gap="truncate && supportingSize !== 'sm' ? 'sm' : 'xs'" class="item-info" :data-truncate="truncate || undefined">
    <Text v-if="title || $slots.default" variant="label-md" :title="truncate ? title : undefined"><slot>{{ title }}</slot></Text>
    <Text v-if="description" :variant="supportingSize === 'sm' ? 'caption-md' : 'body-sm'" :title="truncate ? description : undefined" color="secondary">{{ description }}</Text>
  </Stack>
</template>

<style scoped>
.item-info { overflow-wrap: anywhere; }
.item-info[data-truncate] > * { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
</style>
