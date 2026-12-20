<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue';
import { catalogEntries } from './entries';
import ActionsExample from './ActionsExample.vue';
import CompositionExample from './CompositionExample.vue';
import DataDisplayExample from './DataDisplayExample.vue';
import FeedbackExample from './FeedbackExample.vue';
import FormsExample from './FormsExample.vue';
import LayoutExample from './LayoutExample.vue';
import NavigationExample from './NavigationExample.vue';
import OverlaysExample from './OverlaysExample.vue';

const { id } = defineProps<{ id: string }>();
const entry = computed(() => catalogEntries.find(entry => entry.id === id && !entry.tokenSpecimen));
const examples = {
  Actions: ActionsExample,
  'Data display': DataDisplayExample,
  Feedback: FeedbackExample,
  Forms: FormsExample,
  Layout: LayoutExample,
  Motion: CompositionExample,
  Navigation: NavigationExample,
  Overlays: OverlaysExample,
  Surfaces: CompositionExample,
  Templates: defineAsyncComponent(() => import('./AuthExample.vue')),
};
</script>

<template>
  <main v-if="entry" class="example-stage" :class="{ 'auth-example-stage': entry.group === 'Templates' }">
    <div class="example-content" :data-component="entry.id">
      <component :is="examples[entry.group]" :name="entry.name" />
    </div>
  </main>
  <main v-else class="example-stage">Component preview unavailable.</main>
</template>

<style lang="scss">
@use "../../../../../../../packages/tokens/scss/prefix" as *;

:root:has(.example-stage) {
  background: var(--#{$prefix}-color-page-bg, var(--#{$prefix}-color-canvas-bg));
}
body { margin: 0; }
.example-stage {
  min-block-size: 100dvh;
  display: grid;
  align-items: safe center;
  justify-items: center;
  padding: clamp(12px, 5vw, 28px);
  color: var(--#{$prefix}-color-text-primary-fg);
}
.auth-example-stage {
  min-block-size: 0;
  padding-inline: var(--#{$prefix}-sizing-archetype-control-lg-paddinginline);
}
.example-content {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: var(--#{$prefix}-sizing-spacing-5);
  inline-size: min(100%, 420px);
  min-inline-size: 0;
}
.example-content > :is(.#{$prefix}-avatar, .#{$prefix}-badge, .#{$prefix}-bubble, .#{$prefix}-icon-button, .#{$prefix}-info-button, .#{$prefix}-spinner, .#{$prefix}-tag) {
  align-self: center;
}
.example-content :is(h2, p) { margin-block: 0; }
.example-panel {
  padding: var(--#{$prefix}-sizing-spacing-5);
  border: 1px solid var(--#{$prefix}-color-separator-default-border);
  border-radius: var(--#{$prefix}-sizing-radius-3, 8px);
  background: var(--#{$prefix}-color-panel-bg);
}
.example-stack { display: grid; gap: var(--#{$prefix}-sizing-spacing-4); }
.example-row { display: flex; align-items: center; gap: var(--#{$prefix}-sizing-spacing-4); }
.example-center { display: grid; place-items: center; block-size: 100%; }
.example-color { block-size: 64px; border-radius: inherit; }
.example-notifications { min-block-size: 205px; }

@media (max-width: 450px) {
  .example-stage {
    align-items: start;
    padding-block-start: 32px;
  }
}
</style>
