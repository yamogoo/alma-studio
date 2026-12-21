<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue';
import { Button, Field, Input } from '@alma-tokens/ds-vue';
import { assetKinds, backgroundStyle, type AssetKind } from '@alma-tokens/tokens/backgrounds';
import { imageTypes, readImageAsset } from '../imageAsset';
import { assetSections, backgroundUses, libraryId } from '../backgroundLayers';
import { useThemeBuilderStore } from '../store';

defineProps<{ workspace?: boolean }>();
const store = useThemeBuilderStore();
const selection = ref<AssetKind>('images');
const picker = useTemplateRef<HTMLInputElement>('picker');
const replaceId = ref('');
const error = ref('');
const loading = ref(false);
const section = computed(() => assetSections.find(item => item.id === selection.value)!);
const entries = computed(() => Object.entries(store.config.assets ?? {})
  .filter(([, asset]) => asset.kind === selection.value)
  .map(([id, asset]) => ({ id, asset, uses: backgroundUses(store.config, 'image', id) })));
const descriptions = {
  images: 'Images fill the background and crop to the frame.',
  patterns: 'Patterns repeat at their original size.',
  brandShapes: 'Brand shapes stay centered and fit inside the frame.',
};
function navigate(id: string) {
  if (assetKinds.includes(id as AssetKind)) selection.value = id as AssetKind;
  error.value = '';
}
function reveal(id: string) {
  document.getElementById('asset-' + id)?.focus();
}
async function choose(id = '') {
  replaceId.value = id;
  await nextTick();
  picker.value?.click();
}
async function upload(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files ?? []);
  input.value = '';
  if (!files.length) return;
  error.value = '';
  loading.value = true;
  const kind = selection.value, id = replaceId.value;
  try {
    const added = await Promise.all(files.map(file => readImageAsset(file, kind)));
    store.editTokens(() => {
      const library = store.config.assets ??= {};
      if (id && library[id]) library[id].src = added[0].src;
      else for (const asset of added) library[libraryId(asset.name.replace(/\.[^.]*$/, ''), 'asset', library)] = asset;
    });
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Unable to load the image.';
  } finally {
    loading.value = false;
  }
}
function remove(id: string) {
  if (backgroundUses(store.config, 'image', id).length) return;
  store.editTokens(() => { delete store.config.assets![id]; });
}
defineExpose({ navigation: assetSections, selection, navigate, reveal });
</script>

<template>
  <section class="tb-view asset-library">
    <header>
      <div><h2>{{ section.label }}</h2><p>{{ descriptions[selection] }} Files are stored in this project.</p></div>
      <input ref="picker" type="file" hidden :accept="imageTypes" :multiple="!replaceId" @change="upload"/>
      <Button size="md" :disabled="loading" @click="choose()">{{ loading ? 'Loading…' : 'Add files' }}</Button>
    </header>
    <p v-if="error" role="alert">{{ error }}</p>
    <div v-if="!entries.length" class="workspace-empty">
      <strong>No {{ section.label }} yet</strong>
      <p>Add PNG, JPEG, WebP, AVIF, GIF or SVG files to use in background layers.</p>
    </div>
    <div class="asset-grid">
      <article v-for="{id, asset, uses} in entries" :id="'asset-' + id" :key="id" tabindex="-1">
        <div class="checker">
          <div role="img" :aria-label="asset.name" class="asset-preview" :style="backgroundStyle({assets: store.config.assets}, {image: id})"/>
        </div>
        <Field label="Asset name"><Input :model-value="asset.name" aria-label="Asset name" @change="asset.name = ($event.target as HTMLInputElement).value.trim() || asset.name"/></Field>
        <p v-if="uses.length">Used by {{ uses.join(', ') }}. Unlink to delete.</p>
        <footer>
          <Button size="sm" treatment="subtle" :disabled="loading" @click="choose(id)">Replace</Button>
          <Button size="sm" treatment="transparent" :disabled="loading || !!uses.length" @click="remove(id)">Delete</Button>
        </footer>
      </article>
    </div>
  </section>
</template>

<style scoped lang="scss">
@use '../workbench/previewCheckerboard' as preview;
@use '../../../../../../packages/tokens/scss/foundation/metrics/spacing' as *;
.asset-library,article { display:grid; gap:$spacing-5; align-content:start; }
header,footer { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:$spacing-5; }
header { padding-block:$spacing-6; }
h2,p { margin:0; }
p { color:var(--workspace-muted); font-size:12px; }
.asset-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(min(260px,100%),1fr)); gap:$spacing-8; }
article { min-width:0; }
.checker { @include preview.checkerboard; border-radius:12px; overflow:hidden; }
.asset-preview { aspect-ratio: 16 / 9; }
</style>
