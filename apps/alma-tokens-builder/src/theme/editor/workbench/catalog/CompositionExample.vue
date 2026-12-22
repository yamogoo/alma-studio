<script setup lang="ts">
import { useSlotHosts } from './slotHosts';
import { ref } from 'vue';
import {
  AnimatedContainer, Beam, beamIntents, Button, Card, InteractiveCard, NativeSelect, PageTransition, PreviewArea, Surface, Text,
  type BeamIntent,
} from '@alma-tokens/ds-vue';
import BeamExample from '@alma-tokens/ds-vue/beam-example';
import { intentLabel, type CatalogExampleProps } from './entries';

const props = defineProps<CatalogExampleProps>();
const kit = useSlotHosts(props, {
  AnimatedContainer, PageTransition, Card, InteractiveCard, PreviewArea, Surface,
});

const expanded = ref(false);
const next = ref(false);
const selected = ref(props.variant?.selected === true);
const beamPaused = ref(true);
const beamIntent = ref<BeamIntent | ''>('');
</script>

<template>
  <template v-if="name === 'AnimatedContainer'">
    <Button size="md" :aria-expanded="expanded" @click="expanded = !expanded">{{ expanded ? 'Hide details' : 'Show details' }}</Button>
    <kit.AnimatedContainer v-bind="variant" :transition-key="expanded ? 'expanded' : 'collapsed'">
      <div class="example-panel">
        <Text>Collection summary</Text>
        <Text v-if="expanded" as="p">Colors, geometry and typography are included in this export.</Text>
      </div>
    </kit.AnimatedContainer>
  </template>
  <template v-else-if="name === 'Beam'">
    <BeamExample :caption="label">
      <Beam v-if="variant" v-bind="variant" />
      <Beam v-else :intent="beamIntent || undefined" :paused="beamPaused" />
    </BeamExample>
    <div v-if="!variant" class="beam-controls">
      <NativeSelect v-model="beamIntent" aria-label="Beam color">
        <option value="">Amber</option>
        <option v-for="intent in beamIntents" :key="intent" :value="intent">{{ intentLabel(intent) }}</option>
      </NativeSelect>
      <Button size="md" intent="neutral" treatment="subtle" @click="beamPaused = !beamPaused">{{ beamPaused ? 'Play motion' : 'Pause motion' }}</Button>
    </div>
  </template>
  <template v-else-if="name === 'PageTransition'">
    <Button size="md" @click="next = !next">{{ next ? 'Previous page' : 'Next page' }}</Button>
    <kit.PageTransition :direction="next ? 'forward' : 'back'" v-bind="variant">
      <div :key="String(next)" class="example-panel">{{ next ? 'Export settings' : 'Collection overview' }}</div>
    </kit.PageTransition>
  </template>
  <kit.Card v-else-if="name === 'Card'">
    <Text variant="title-sm">Workspace palette</Text>
    <Text as="p" variant="body-sm" color="secondary">Review collection colors and typography.</Text>
    <Button intent="action" treatment="subtle" size="md">View collection</Button>
  </kit.Card>
  <kit.InteractiveCard v-else-if="name === 'InteractiveCard'" :selected="selected" v-bind="variant" :aria-pressed="(variant?.selected ?? selected) || variant?.state === 'selected'" @click="selected = !selected">
    <Text variant="title-sm">Workspace palette</Text>
    <Text as="span" variant="body-sm" color="secondary">Select this collection</Text>
  </kit.InteractiveCard>
  <kit.PreviewArea v-else-if="name === 'PreviewArea'" v-bind="variant"><div class="example-panel">Collection preview</div></kit.PreviewArea>
  <kit.Surface v-else-if="name === 'Surface'" class="example-panel" v-bind="variant"><Text>Collection surface</Text></kit.Surface>
</template>

<style scoped lang="scss">
@use '../../../../../../../packages/tokens/scss/prefix' as *;

.beam-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: var(--#{$prefix}-sizing-spacing-6);
}
@media (prefers-reduced-motion: reduce) {
  .beam-controls > button { display: none; }
}
</style>
