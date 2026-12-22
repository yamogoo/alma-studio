<script setup lang="ts">
import { computed, onBeforeUnmount, shallowRef, useId, useTemplateRef } from 'vue';
import { Button, ComponentIcon, Menu, PlusIcon } from '@alma-tokens/ds-vue';
import type { ComponentOrigin, OriginTarget } from './componentOrigin';

defineOptions({ inheritAttrs: false });
const props = defineProps<{ origin: ComponentOrigin; label: string; kit?: boolean; insert?: boolean }>();
const emit = defineEmits<{ source: [target: OriginTarget] }>();
const anchor = shallowRef<HTMLElement>();
const tip = useTemplateRef('tip');
const tooltipId = useId();
let timer: ReturnType<typeof setTimeout> | undefined;
function hide() {
  clearTimeout(timer);
  tip.value?.hidePopover();
  window.removeEventListener('scroll', hide, true);
}
function show(event: Event) {
  hide();
  const trigger = event.currentTarget as HTMLElement;
  timer = setTimeout(() => {
    if (!tip.value || anchor.value || !trigger.isConnected || !trigger.getClientRects().length) return;
    const rect = trigger.getBoundingClientRect();
    tip.value.showPopover();
    const { offsetWidth, offsetHeight } = tip.value;
    tip.value.style.left = Math.max(8, Math.min(rect.right + 8, innerWidth - offsetWidth - 8)) + 'px';
    tip.value.style.top = Math.max(8, Math.min(rect.top, innerHeight - offsetHeight - 8)) + 'px';
    window.addEventListener('scroll', hide, true);
  }, 360);
}
onBeforeUnmount(hide);
const description = computed(() => [
  'Source · ' + props.origin.chain.at(-1),
  'Structure · ' + props.origin.structure.join(' · '),
  'Inheritance · ' + props.origin.chain.join(' → '),
  'Local overrides · ' + props.origin.overrides,
].join('\n'));

function context(event: MouseEvent | KeyboardEvent) {
  hide();
  if (!props.origin.source) return;
  if (event instanceof KeyboardEvent && event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return;
  event.preventDefault();
  event.stopPropagation();
  anchor.value = event.currentTarget as HTMLElement;
}
</script>

<template>
  <component :is="kit ? Button : 'button'" type="button" class="origin-row" v-bind="$attrs"
    :aria-describedby="tooltipId" @mouseenter="show" @mouseleave="hide" @focus="show" @blur="hide" @pointerdown="hide" :aria-haspopup="origin.source ? 'menu' : undefined"
    :data-origin="origin.kind" :data-composite="origin.composite || undefined" @contextmenu="context" @keydown="context">
    <ComponentIcon v-if="!kit" />
    <span class="origin-label">
      <span class="name">{{ label }}</span>
      <span class="tags" aria-hidden="true">
        <span>{{ origin.kind }}</span>
        <span v-if="origin.composite" class="structure">
          <span>Composite</span>
          <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor">
            <path d="m8 2 6 3-6 3-6-3zM2 8l6 3 6-3M2 11l6 3 6-3"/>
          </svg>
        </span>
      </span>
    </span>
    <PlusIcon v-if="insert" />
  </component>
  <div ref="tip" :id="tooltipId" role="tooltip" popover="manual" class="origin-tip">
    <strong>{{ label }}</strong> · {{ origin.kind }}{{ origin.composite ? ' · Composite' : '' }}
    <div>{{ description }}</div>
  </div>
  <Menu v-if="anchor && origin.source" :open="true" :anchor-element="anchor" label="Component actions" size="sm"
    :items="[{ value: 'source', label: 'Go to source' }]" @close="anchor = undefined" @select="emit('source', origin.source)" />
</template>

<style scoped>
.origin-tip {
  position: fixed; inset: auto; margin: 0; pointer-events: none;
  max-width: min(320px, calc(100vw - 16px)); overflow-wrap: anywhere;
  color: var(--workspace-text); background: var(--workspace-bg); border: 1px solid var(--workspace-border);
  border-radius: var(--shell-radius); padding: 8px 10px; font: var(--shell-font);
  box-shadow: 0 3px 12px color-mix(in srgb, var(--workspace-text) 10%, transparent);
}
.origin-tip div { white-space: pre-line; color: var(--workspace-muted); margin-top: 4px; }
.origin-row { min-width: 0; width: 100%; }
.origin-row :deep([class$="-button__label"]) { width: 100%; min-width: 0; }
.origin-label { display: flex; align-items: center; flex: 1; min-width: 0; gap: 4px; text-align: start; }
.name { flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
[data-composite] .name { flex-shrink: 0; flex-basis: auto; max-width: calc(100% - 62px); }
.tags { display: inline-flex; min-width: 0; gap: 2px; color: var(--workspace-muted); font: var(--shell-font); font-size: calc(var(--shell-font-size) - 2px); line-height: 14px; }
.tags > span { background: var(--shell-fill); border-radius: calc(var(--shell-radius) / 2); padding-inline: 3px; }
.structure { container: structure / inline-size; width: 52px; min-width: 18px; box-sizing: border-box; text-align: center; }
.structure svg { display: none; margin: 1px auto; }
@container structure (width < 45px) {
  .structure span { display: none; }
  .structure svg { display: block; }
}
</style>
