<script setup lang="ts">
import '@fontsource-variable/geist'
import Card from '../../components/surfaces/card/Card.vue'

defineProps<{ caption?: string }>()
</script>

<template>
  <figure class="beam-example">
    <Card class="reminder">
      <strong>Streak at risk</strong>
      <p>Check in before midnight to keep your 14-day streak.</p>
      <slot />
    </Card>
    <figcaption>{{ caption || 'Beam' }}</figcaption>
  </figure>
</template>

<style scoped lang="scss">
@use '../../../../tokens/scss/prefix' as *;

.beam-example {
  --ink: light-dark(var(--#{$prefix}-color-role-neutral-1000), var(--#{$prefix}-color-text-primary-fg));
  --paper: color-mix(in srgb, var(--#{$prefix}-color-canvas-bg) 96%, var(--ink));
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  justify-items: center;
  gap: var(--#{$prefix}-sizing-spacing-9);
  margin: 0;
  padding-block: var(--#{$prefix}-sizing-spacing-9);
  background: var(--paper);
}

:where([data-theme='dark']) .beam-example { color-scheme: dark; }

figcaption {
  font: var(--#{$prefix}-typography-label-sm-fontweight) 12px/16px var(--#{$prefix}-typography-label-sm-fontfamily);
  color: color-mix(in srgb, var(--ink) 57%, var(--paper));
}

.reminder {
  position: relative;
  inline-size: min(100%, 256px);
  min-block-size: 96px;
  padding: var(--#{$prefix}-sizing-spacing-7) 20px;
  font: 14px/20px var(--#{$prefix}-typography-body-md-fontfamily);
  gap: var(--#{$prefix}-sizing-spacing-4);
  border-radius: var(--#{$prefix}-sizing-radius-3);
  background: var(--paper);
  color: color-mix(in srgb, var(--ink) 88%, var(--paper));
  box-shadow:
    inset 0 0 0 var(--#{$prefix}-sizing-strokewidth-1) color-mix(in srgb, var(--#{$prefix}-color-role-neutral-0) 14%, var(--#{$prefix}-color-canvas-bg)),
    0 var(--#{$prefix}-sizing-spacing-4) var(--#{$prefix}-sizing-spacing-7) color-mix(in srgb, var(--#{$prefix}-color-mask-fill) 4%, transparent);
}

.reminder strong { font-weight: var(--#{$prefix}-typography-label-md-fontweight); }

.reminder p {
  letter-spacing: 0.013em;
  max-inline-size: 14.5em;
  margin: 0;
  color: color-mix(in srgb, var(--ink) 64%, var(--paper));
}
</style>
