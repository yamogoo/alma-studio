<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useTemplateRef } from 'vue';
import { Button, Image, TextInput } from '@alma-tokens/ds-vue';
import { imageTypes, readImageAsset, type ImageContent } from '../../imageAsset';
import { useThemeBuilderStore } from '../../store';

const props = defineProps<{ image?: ImageContent }>();
const emit = defineEmits<{ edit: [image?: ImageContent, field?: string] }>();
const store = useThemeBuilderStore();
const assets = computed(() => Object.entries(store.config.assets ?? {}));
const picker = useTemplateRef<HTMLInputElement>('picker');
const loading = ref(false);
const error = ref('');
let mounted = true;
onBeforeUnmount(() => { mounted = false; });

function replace(src?: string) {
  error.value = '';
  emit('edit', src ? { src, alt: props.image?.alt ?? '' } : undefined);
}
async function upload(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  loading.value = true;
  error.value = '';
  try {
    const asset = await readImageAsset(file, 'images');
    if (mounted) replace(asset.src);
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Cannot open this image.';
  } finally {
    loading.value = false;
  }
}
function choose(event: Event) {
  const select = event.target as HTMLSelectElement;
  const asset = store.config.assets?.[select.value];
  if (asset) replace(asset.src);
  select.value = '';
}
</script>

<template>
  <div class="image-editor">
    <div class="source">
      <Image size="lg" :src="image?.src" />
      <div class="actions">
        <input ref="picker" type="file" aria-label="Image file" hidden :accept="imageTypes" @change="upload" />
        <Button size="sm" intent="action" treatment="subtle" :disabled="loading" @click="picker?.click()">
          {{ loading ? 'Loading…' : image ? 'Replace image' : 'Upload image' }}
        </Button>
        <Button v-if="image" size="sm" intent="action" treatment="transparent" :disabled="loading" @click="replace()">Remove image</Button>
      </div>
    </div>
    <select v-if="assets.length" aria-label="Choose project image" :disabled="loading" @change="choose">
      <option value="" disabled selected>Choose from assets…</option>
      <option v-for="[id, asset] in assets" :key="id" :value="id">{{ asset.name }}</option>
    </select>
    <p v-if="error" role="alert">{{ error }}</p>
    <label v-if="image">Alt text
      <TextInput size="sm" aria-label="Alt text" :model-value="image.alt" placeholder="Describe the image"
        @update:model-value="emit('edit', { src: image.src, alt: $event }, 'alt')" />
      <small>Leave blank for decorative images.</small>
    </label>
  </div>
</template>

<style scoped>
.image-editor, label, .actions { display: grid; grid-template-columns: minmax(0, 1fr); gap: 6px; }
.image-editor { gap: 10px; min-width: 0; }
.source { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
.actions { flex: 1 0 106px; gap: 2px; }
label, small { font-size: 12px; color: var(--workspace-muted); }
select {
  min-width: 0; padding: 6px; border-radius: 6px; border: 1px solid var(--workspace-border);
  background: var(--workspace-bg); color: var(--workspace-text); font-size: 13px;
}
p { font-size: 12px; margin: 0; }
</style>
