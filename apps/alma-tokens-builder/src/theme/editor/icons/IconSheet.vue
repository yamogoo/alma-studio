<script setup lang="ts">
import { onMounted, onUnmounted, ref, shallowRef } from 'vue';
import loaders from 'virtual:alma-icon-library';
import type { IconSection } from './iconLibrary';

const props = defineProps<{ section: IconSection; highlight?: string }>();
const sheet = ref<HTMLElement>();
const images = shallowRef<Record<string, string>>();
const visible = ref(false);
const failed = ref(false);
let observer: IntersectionObserver;

async function load() {
  failed.value = false;
  try {
    images.value = await loaders[props.section.title]();
  } catch {
    failed.value = true;
  }
}

onMounted(() => {
  observer = new IntersectionObserver(([entry]) => {
    visible.value = entry.isIntersecting;
    if (visible.value && !images.value) void load();
  });
  observer.observe(sheet.value!);
});
onUnmounted(() => observer.disconnect());
</script>

<template>
  <section ref="sheet" class="icon-sheet" :data-section="section.title">
    <h2>{{ section.title }}</h2>
    <button v-if="failed" type="button" class="icon-sheet__retry" @click="load">Couldn’t load icons. Retry</button>
    <div v-for="row in section.rows" :key="row.name" class="icon-sheet__row"
      :data-name="row.name" :class="{ 'is-match': highlight === row.name }">
      <h3>{{ row.name }}</h3>
      <div class="icon-sheet__variants">
        <template v-if="visible && images">
          <template v-for="(key, index) in row.variants" :key="index">
            <!-- Only the pinned package's SVG files enter this module. -->
            <span v-if="key" class="icon-sheet__glyph" role="img" :aria-label="key" :title="key"
              :style="{ gridColumn: row.name === 'mascotYamogoo' ? 'auto' : index + 1 }" v-html="images[key]" />
          </template>
          <span v-if="!row.variants[0]" class="icon-sheet__empty">No outline variant</span>
          <span v-if="!row.variants[5]" class="icon-sheet__empty is-fill">No fill variant</span>
        </template>
      </div>
    </div>
  </section>
</template>

<style scoped lang="scss">
.icon-sheet {
  position: relative;
  box-sizing: border-box;
  width: 800px;
  padding: 64px;
  --row-gap: 24px;
  &[data-section='Oven'] { --row-gap: 20px; }

  h2 { margin: 0 0 48px; font: 600 48px/48px "Geist Variable", sans-serif; letter-spacing: -1.5px; }
  h3 { margin: 0; padding: 16px 0 var(--row-gap); font: 400 16px/24px "Geist Variable", sans-serif; letter-spacing: 0; }
  &__row + &__row { margin-top: var(--row-gap); }
  &__row.is-match { background: var(--workspace-hover); box-shadow: 0 0 0 12px var(--workspace-hover); }
  &__variants {
    display: grid;
    grid-template-columns: repeat(10, 24px);
    column-gap: 48px;
    height: 24px;
    place-items: center;
  }
  &__glyph {
    display: grid;
    place-items: center;
    grid-row: 1;
    width: 24px;
    height: 24px;
    :deep(svg) { max-width: 24px; max-height: 24px; }
  }
  &__empty {
    grid-area: 1 / 1 / 2 / 6;
    justify-self: stretch;
    padding-left: 8px;
    background: var(--workspace-control);
    color: var(--workspace-muted);
    font-size: 14px;
    line-height: 24px;
    &.is-fill { grid-column: 6 / 11; }
  }
  &__retry { position: absolute; top: 120px; }
}
@scope ([data-theme='dark']) to ([data-theme]) {
  .icon-sheet__glyph { filter: invert(1); }
}
</style>
