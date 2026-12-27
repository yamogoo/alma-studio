<script setup lang="ts">
import Stack from '../stack/Stack.vue'
import Text from '../../data-display/text/Text.vue'

defineProps<{ title?: string; description?: string }>()
</script>

<template>
  <Stack gap="xs" class="item-info">
    <Text v-if="title || $slots.default" variant="label-md"><slot>{{ title }}</slot></Text>
    <Text v-if="description" variant="body-sm" color="secondary">{{ description }}</Text>
  </Stack>
</template>

<style scoped>
.item-info { overflow-wrap: anywhere; }
</style>
