/// <reference types="vite/client" />
declare module '*.vue' {
  import type { DefineComponent } from 'vue';
  const component: DefineComponent;
  export default component;
}

declare module 'virtual:alma-component-api' {
  const api: Record<string, import('./theme/editor/documentation/types').ComponentApiMetadata>;
  export default api;
}
