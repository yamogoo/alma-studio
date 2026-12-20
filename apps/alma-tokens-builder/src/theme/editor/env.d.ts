declare const __AUTHOR_NAME__: string;
declare const __AUTHOR_NICNAME__: string;
declare const __AUTHOR_GITHUB__: string;
declare const __APP_RELEASE_YEAR__: string;
declare const __APP_VERSION__: string;

declare module "*.vue" {
  import type { DefineComponent } from "vue";

  const component: DefineComponent<Record<string, unknown>, object, unknown>;
  export default component;
}
