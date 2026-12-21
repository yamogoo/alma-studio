<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { computed, useAttrs } from 'vue'
import { safeLinkHref, safeLinkRel } from '../../../composables/safeLink'
defineOptions({ name: 'InteractiveCard', inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    /** A destination renders a native link; otherwise the card is a native button. */
    href?: string
    intent?: 'neutral' | 'accent'
    treatment?: 'solid' | 'outline'
    /** Controlled selection, independent of keyboard focus. */
    selected?: boolean
    disabled?: boolean
    /** Explicit visual state for previews; normally use native hover/active and selected/disabled. */
    state?: 'default' | 'hover' | 'pressed' | 'selected' | 'disabled'
  }>(),
  {
    href: undefined,
    intent: 'neutral',
    treatment: 'solid',
    selected: undefined,
    disabled: false,
    state: undefined,
  },
)
defineSlots<{ default(): unknown }>()
const emit = defineEmits<{ click: [event: MouseEvent] }>()
const attrs = useAttrs()
const destination = computed(() => safeLinkHref(props.href))
const forwarded = () => Object.fromEntries(Object.entries(attrs).filter(([key]) => key !== 'rel'))
const isDisabled = computed(() => props.disabled || props.state === 'disabled')
const isSelected = computed(() => props.selected || props.state === 'selected')
const visualState = computed(() =>
  isDisabled.value ? 'disabled' : (props.state ?? (isSelected.value ? 'selected' : 'default')),
)
// Native links use Enter; native buttons use Enter/Space. Disabled links cannot navigate.
function guardDisabled(event: MouseEvent) {
  if (!isDisabled.value) return
  event.preventDefault()
  event.stopImmediatePropagation()
}
function activate(event: MouseEvent) {
  if (!isDisabled.value) emit('click', event)
}
</script>

<template>
  <component
    v-bind="forwarded()"
    :is="href !== undefined ? ark.a : ark.button"
    :class="`${dsPrefix}-interactive-card`"
    :href="isDisabled ? undefined : destination" :rel="href === undefined ? undefined : safeLinkRel(attrs.target, attrs.rel)"
    :type="href === undefined ? 'button' : undefined"
    :disabled="href === undefined ? isDisabled : undefined"
    :role="href !== undefined && isDisabled ? 'link' : undefined"
    :aria-disabled="isDisabled || undefined"
    :aria-current="href !== undefined && isSelected && !isDisabled ? 'true' : undefined"
    :aria-pressed="
      href === undefined && (selected !== undefined || state === 'selected')
        ? isSelected
        : undefined
    "
    :tabindex="isDisabled ? -1 : undefined"
    :data-intent="intent"
    :data-treatment="treatment"
    :data-state="visualState"
    :data-forced-state="state !== undefined ? '' : undefined"
    :data-disabled="isDisabled ? '' : undefined"
    @click.capture="guardDisabled"
    @click="activate"
  >
    <component :is="href === undefined ? 'span' : 'div'" :class="`${dsPrefix}-interactive-card__surface`">
      <slot />
    </component>
  </component>
</template>

<style src="./interactive-card-tokens.scss" lang="scss" />
<style lang="scss">
@use "../../../../../tokens/scss/prefix" as *;
@use "../../../styles/backgroundEffects" as effects;

.#{$prefix}-interactive-card {
  --_card-background: var(--#{$prefix}-interactive-card-background-default);
  --_card-border: var(--#{$prefix}-interactive-card-border-default);
  --#{$prefix}-interactive-card-radius: var(--#{$prefix}-sizing-radius-7);
  --#{$prefix}-interactive-card-border-width: var(--#{$prefix}-sizing-strokewidth-1);

  position: relative;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  min-inline-size: 0;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: var(--#{$prefix}-interactive-card-radius);
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: start;
  text-decoration: none;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.#{$prefix}-interactive-card__surface {
  @include effects.backdrop(card);
  display: flex;
  flex: 1;
  flex-direction: column;
  box-sizing: border-box;
  min-inline-size: 0;
  min-block-size: inherit;
  overflow: clip;
  padding: var(--#{$prefix}-interactive-card-border-width);
  border: 0 solid var(--_card-border);
  border-radius: inherit;
  background-color: var(--_card-background);

  /* Preserve Figma's fractional inset stroke without rounding the layout border to 1px. */
  box-shadow: inset 0 0 0 var(--#{$prefix}-interactive-card-border-width) var(--_card-border);
}

@media (hover: hover) {
  .#{$prefix}-interactive-card:not([data-forced-state], [data-disabled]):hover {
    --_card-background: var(--#{$prefix}-interactive-card-background-hover);
    --_card-border: var(--#{$prefix}-interactive-card-border-hover);
  }
}

.#{$prefix}-interactive-card[data-state='hover'] {
  --_card-background: var(--#{$prefix}-interactive-card-background-hover);
  --_card-border: var(--#{$prefix}-interactive-card-border-hover);
}

.#{$prefix}-interactive-card:not([data-forced-state], [data-disabled]):active,
.#{$prefix}-interactive-card[data-state='pressed'] {
  --_card-background: var(--#{$prefix}-interactive-card-background-pressed);
  --_card-border: var(--#{$prefix}-interactive-card-border-pressed);
}

.#{$prefix}-interactive-card[data-state='selected'] {
  --_card-background: var(--#{$prefix}-interactive-card-background-selected);
  --_card-border: var(--#{$prefix}-interactive-card-border-selected);
}

.#{$prefix}-interactive-card:focus-visible,
.#{$prefix}-interactive-card[data-state='selected'] {
  outline: var(--#{$prefix}-sizing-strokewidth-2) solid var(--#{$prefix}-color-accessibility-focusring-border);
  outline-offset: var(--#{$prefix}-sizing-spacing-2);
}

.#{$prefix}-interactive-card[data-disabled] {
  --_card-background: var(--#{$prefix}-interactive-card-background-disabled);
  --_card-border: var(--#{$prefix}-interactive-card-border-disabled);

  outline: none;
  cursor: not-allowed;
}
</style>
