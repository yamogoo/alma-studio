<script setup lang="ts">
import { computed, ref, useId, watch, watchPostEffect } from 'vue';
import { CrossIcon } from '@alma-tokens/ds-vue';
import { previewGroups } from './contracts/componentApi';
import PreviewValue from './contracts/PreviewValue.vue';
import type { Definition, Value, Values } from './contracts/model';

const props = defineProps<{
  definition: Definition;
  values: Values;
  pins?: Values;
  camera: { x: number; y: number; scale: number };
}>();
const emit = defineEmits<{ change: [key?: string, value?: Value] }>();
const id = useId();
const trigger = ref<HTMLButtonElement>();
const panel = ref<HTMLElement>();
const open = ref(false);
const groups = computed(() => previewGroups(props.definition));
const count = computed(() => Object.keys(props.pins ?? {}).length);

function close(focus = false) {
  if (!open.value) return;
  open.value = false;
  panel.value?.hidePopover();
  if (focus) trigger.value?.focus({ preventScroll: true });
}
function toggle() {
  if (open.value) return close();
  panel.value?.showPopover();
  open.value = true;
  place();
  panel.value?.querySelector<HTMLElement>('select, input')?.focus({ preventScroll: true });
}

// The popover lives in the top layer so zoom and fixed-height sections never
// shrink or clip the controls. Keep the actual specimen clear on either side.
function place() {
  const button = trigger.value;
  const el = panel.value;
  if (!open.value || !button || !el) return;
  const rect = button.getBoundingClientRect();
  const article = button.closest('article')!;
  const top = article.getBoundingClientRect().top;
  const section = article.closest('[data-fixed-height]')?.getBoundingClientRect();
  if (rect.right < 0 || rect.left > innerWidth || rect.bottom < Math.max(0, section?.top ?? 0)
      || top > Math.min(innerHeight, section?.bottom ?? innerHeight)) return close();
  const gap = 8;
  const above = top - 2 * gap;
  const below = innerHeight - rect.bottom - 2 * gap;
  const up = below < el.scrollHeight + 2 && above > below;
  el.style.maxHeight = Math.max(96, up ? above : below) + 'px';
  el.style.left = Math.max(gap, Math.min(innerWidth - el.offsetWidth - gap, (rect.left + rect.right - el.offsetWidth) / 2)) + 'px';
  el.style.top = Math.max(gap, Math.min(innerHeight - el.offsetHeight - gap,
    up ? top - gap - el.offsetHeight : rect.bottom + gap)) + 'px';
}

watch([() => props.camera.x, () => props.camera.y, () => props.camera.scale, () => props.values], place, { flush: 'post' });
watchPostEffect(cleanup => {
  if (!open.value || !trigger.value || !panel.value) return;
  const article = trigger.value.closest('article')!;
  const outside = (event: Event) => { if (!article.contains(event.target as Node)) close(); };
  const escape = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    event.preventDefault();
    close(true);
  };
  const observer = new ResizeObserver(place);
  observer.observe(article);
  observer.observe(panel.value);
  window.addEventListener('resize', place);
  window.addEventListener('scroll', place, true);
  window.addEventListener('pointerdown', outside, true);
  window.addEventListener('focusin', outside);
  window.addEventListener('keydown', escape, true);
  cleanup(() => {
    observer.disconnect();
    window.removeEventListener('resize', place);
    window.removeEventListener('scroll', place, true);
    window.removeEventListener('pointerdown', outside, true);
    window.removeEventListener('focusin', outside);
    window.removeEventListener('keydown', escape, true);
  });
});
</script>

<template>
  <div v-if="groups.length" class="preview-props">
    <button ref="trigger" class="trigger" type="button" aria-label="Props" :title="definition.name + ' props'"
      :aria-controls="id" :aria-expanded="open" @click="toggle">
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
        <path d="M1 5h3m4 0h7M1 11h7m4 0h3"/><circle cx="6" cy="5" r="2"/><circle cx="10" cy="11" r="2"/>
      </svg>
      Props <span v-if="count" class="count">{{ count }}</span>
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">
        <path d="m2 4 4 4 4-4"/>
      </svg>
    </button>
    <div :id="id" ref="panel" popover="manual" class="panel" role="group" :aria-label="definition.name + ' props'"
      @wheel.stop @pointerdown.stop>
      <header>
        <strong>{{ definition.name }}</strong>
        <button type="button" :disabled="!count" @click="emit('change')">Reset</button>
        <button type="button" aria-label="Close props" @click="close(true)"><CrossIcon /></button>
      </header>
      <section v-for="group in groups" :key="group.label">
        <strong>{{ group.label }}</strong>
        <div v-for="[key, facet] in group.rows" :key="key" class="prop" :class="{ computed: facet.compute }">
          <span :title="facet.description">{{ facet.label || facet.name }}</span>
          <output v-if="facet.compute">{{ values[key] ?? '—' }}</output>
          <PreviewValue v-else interactive :facet="facet" :label="facet.name" :class="{ pinned: pins?.[key] !== undefined }"
            :value="pins?.[key]" :current="values[key]" @change="emit('change', key, $event)" />
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.preview-props {
  display: flex; justify-content: center; margin: -8px 0 12px;
  --sheet: rgb(from var(--paper) r g b / 1);
  --tint: color-mix(in srgb, var(--component) 11%, var(--sheet));
  --edge: color-mix(in srgb, var(--component) 60%, var(--line));
}
button, :deep(select), :deep(input), :deep(.entry button) {
  display: inline-flex; align-items: center; gap: 6px; justify-content: center;
  border-radius: 6px; cursor: pointer; font: inherit; color: var(--ink);
  padding: 4px 7px; height: 28px; border: 1px solid transparent; background: transparent;
}
button:hover:enabled, :deep(select:hover) { background: var(--tint); }
button:focus-visible, :deep(select:focus-visible) { outline: 2px solid var(--accent); outline-offset: 1px; }
button:disabled { opacity: .45; cursor: default; }
.trigger {
  font-size: 12px; font-weight: 540; padding-inline: 10px; color: var(--sub);
  border-color: var(--line); background: var(--sheet); border-radius: 16px;
}
.trigger[aria-expanded=true], .trigger:has(.count), .pinned {
  background: var(--tint); border-color: var(--edge); color: var(--ink);
}
.trigger[aria-expanded=true] svg:last-child { transform: rotate(180deg); }
.count { font-variant-numeric: tabular-nums; font-weight: 650; }
.panel {
  position: fixed; inset: auto; margin: 0; width: min(292px, calc(100vw - 16px)); box-sizing: border-box;
  border: 1px solid var(--line); border-radius: 12px; padding: 8px 12px 12px;
  color: var(--ink); background: var(--sheet); box-shadow: 0 6px 24px rgb(0 0 0 / .16);
  overflow: auto; overscroll-behavior: contain; touch-action: pan-y; cursor: default; font: inherit; font-size: 13px;
}
header { display: flex; align-items: center; gap: 2px; padding-bottom: 6px; border-bottom: 1px solid var(--line); }
strong { flex: 1; min-width: 0; font-weight: 600; }
header button { font-size: 12px; }
header :deep(svg) { width: 14px; height: 14px; }
section { margin-top: 12px; overflow-wrap: anywhere; }
section > strong { font-size: 12px; }
.prop { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); align-items: center; gap: 8px; margin-top: 9px; }
:deep(select), :deep(input) { box-sizing: border-box; width: 100%; display: block; height: 32px; border-color: var(--line); background: var(--sheet); }
:deep(option) { color: var(--ink); background: var(--sheet); }
.computed { font-size: 12px; color: var(--sub); }
output { padding-inline: 8px; }
</style>
