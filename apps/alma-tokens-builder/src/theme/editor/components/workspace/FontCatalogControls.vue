<script setup lang="ts">
import { Button, Text } from '@alma-tokens/ds-vue';
import { useFontCatalog } from '../../fontCatalog';

const fonts = useFontCatalog();
void fonts.load();
</script>

<template>
  <div class="font-controls">
    <slot />
    <Button v-if="fonts.supportsLocal && fonts.localStatus !== 'ready'" size="sm" intent="action" treatment="transparent"
      :disabled="fonts.localStatus === 'loading'" @click="fonts.loadLocal">Add local fonts</Button>
  </div>
  <Text v-if="fonts.status === 'loading'" role="status" variant="label-sm" color="secondary">Loading Google Fonts…</Text>
  <div v-else-if="fonts.status === 'error'" class="font-controls">
    <Text role="status" variant="label-sm">Google Fonts unavailable</Text>
    <Button size="sm" intent="action" treatment="transparent" @click="fonts.load">Retry</Button>
  </div>
  <Text v-if="fonts.localStatus === 'error'" role="status" variant="label-sm">Allow local font access in your browser or enter a family name.</Text>
  <Text v-if="fonts.failed.size" role="status" variant="label-sm">Could not preview {{ [...fonts.failed].join(', ') }}.</Text>
</template>

<style scoped>
.font-controls { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; }
</style>
