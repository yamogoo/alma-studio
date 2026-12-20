import { createApp } from 'vue';
import CatalogPreview from './CatalogPreview.vue';

export function mountPreview(id: string) {
  createApp(CatalogPreview, { id }).mount('#app');
}
