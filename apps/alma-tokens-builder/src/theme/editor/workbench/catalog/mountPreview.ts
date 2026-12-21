import { createApp, h } from 'vue';
import { AlmaThemeProvider } from '@alma-tokens/ds-vue';
import { previewOverrides } from './previewDefaults';
import CatalogPreview from './CatalogPreview.vue';

export function mountPreview(id: string) {
  createApp(() => h(AlmaThemeProvider, { overrides: previewOverrides }, () => h(CatalogPreview, { id }))).mount('#app');
}
