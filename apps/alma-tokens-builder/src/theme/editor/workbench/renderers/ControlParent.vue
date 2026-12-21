<template>
  <Button v-if="parentStyle" as="div" intent="neutral" treatment="subtle" aria-label="Parent control" :style="buttonGeometry(parentStyle)">
    Parent
    <template #trailing-slot><slot /></template>
  </Button>
  <slot v-else />
</template>

<script setup lang="ts">
import { Button } from '@alma-tokens/ds-vue';
import type { CSSProperties } from 'vue';
import { buttonGeometry } from './controlGeometry';

defineProps<{ parentStyle?: CSSProperties }>();
</script>
