import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';
import { createApp, h } from 'vue';
import { AlmaThemeProvider } from '@alma-tokens/ds-vue';
import { previewOverrides } from './previewDefaults';
import SystemPreviewCanvas from './SystemPreviewCanvas.vue';

export function mountCanvas() {
  createApp(() => h(AlmaThemeProvider, { overrides: previewOverrides }, () => h(SystemPreviewCanvas))).mount('#app');
}
