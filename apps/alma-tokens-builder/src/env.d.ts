/// <reference types="vite/client" />
declare module '*.vue' {
  import type { DefineComponent } from 'vue';
  const component: DefineComponent;
  export default component;
}

declare module 'virtual:alma-api-schema' {
  const validate: import('ajv').ValidateFunction;
  export default validate;
}
declare module 'virtual:alma-component-api' {
  const api: Record<string, import('./theme/editor/documentation/types').ComponentApiMetadata>;
  export default api;
}
declare module 'virtual:alma-component-source' {
  const sources: Record<string, import('./theme/editor/documentation/types').ComponentSource[]>;
  export default sources;
}
declare module 'virtual:alma-logo-thumbnails' {
  const images: Record<string, string>;
  export default images;
}
declare module 'virtual:alma-icon-library' {
  const loaders: Record<string, () => Promise<Record<string, string>>>;
  export default loaders;
}
declare module 'virtual:vue-icons' {
  export interface IconPage {
    names: string[];
    load: () => Promise<Record<string, string>>;
  }
  const loaders: Record<string, () => Promise<IconPage[]>>;
  export default loaders;
}
