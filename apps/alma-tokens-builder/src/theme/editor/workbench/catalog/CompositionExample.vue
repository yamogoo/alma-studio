<script setup lang="ts">
import { ref } from 'vue';
import {
  AnimatedContainer, Beam, beamIntents, Button, Card, InteractiveCard, PageTransition, PreviewArea, Surface, Text,
} from '@alma-tokens/ds-vue';
import type { ComponentName } from './entries';

defineProps<{ name: ComponentName }>();

const expanded = ref(false);
const next = ref(false);
const selected = ref(false);
const beamPaused = ref(false);
const intentLabel = (intent: string) => intent.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, value => value.toUpperCase());
</script>

<template>
  <template v-if="name === 'AnimatedContainer'">
    <Button size="md" :aria-expanded="expanded" @click="expanded = !expanded">{{ expanded ? 'Hide details' : 'Show details' }}</Button>
    <AnimatedContainer :transition-key="expanded ? 'expanded' : 'collapsed'">
      <div class="example-panel">
        <Text>Collection summary</Text>
        <Text v-if="expanded" as="p">Colors, geometry and typography are included in this export.</Text>
      </div>
    </AnimatedContainer>
  </template>
  <template v-else-if="name === 'Beam'">
    <Button size="md" intent="neutral" treatment="subtle" :pressed="beamPaused" @click="beamPaused = !beamPaused">{{ beamPaused ? 'Resume motion' : 'Pause motion' }}</Button>
    <div class="beam-demo-grid">
      <Card v-for="intent in beamIntents" :key="intent" class="beam-demo-card">
        <Text variant="label-md">{{ intentLabel(intent) }}</Text>
        <Beam :intent="intent" :paused="beamPaused" />
      </Card>
    </div>
  </template>
  <template v-else-if="name === 'PageTransition'">
    <Button size="md" @click="next = !next">{{ next ? 'Previous page' : 'Next page' }}</Button>
    <PageTransition :direction="next ? 'forward' : 'back'">
      <div :key="String(next)" class="example-panel">{{ next ? 'Export settings' : 'Collection overview' }}</div>
    </PageTransition>
  </template>
  <InteractiveCard v-else-if="name === 'InteractiveCard'" :selected="selected" :aria-pressed="selected" @click="selected = !selected">
    <Text variant="title-sm">Workspace palette</Text>
    <Text as="span" variant="body-sm" color="secondary">Select this collection</Text>
  </InteractiveCard>
  <PreviewArea v-else-if="name === 'PreviewArea'"><div class="example-panel">Collection preview</div></PreviewArea>
  <Surface v-else-if="name === 'Surface'" class="example-panel"><Text>Collection surface</Text></Surface>
</template>

<style scoped lang="scss">
@use '../../../../../../../packages/tokens/scss/prefix' as *;

.beam-demo-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--#{$prefix}-sizing-spacing-8);
}
.beam-demo-card {
  position: relative;
  min-width: 0;
  display: grid;
  place-items: center;
  text-align: center;
  padding: var(--#{$prefix}-sizing-spacing-8);
}
</style>
