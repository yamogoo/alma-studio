import { computed, ref, shallowRef, watch, type Ref } from 'vue';
import { dsPrefix } from '@alma-tokens/ds-vue';
import { requestService } from '../services';
import { useThemeBuilderStore } from '../store';
import type { CanvasSettings } from './catalog/canvasContract';
import type { TokenEdit } from './tokenCode';

// The workspace and the embedded UI kit load independently. A constructed sheet
// belongs to its iframe document and cascades after all linked/injected styles,
// including the runtime profile loaded by a late import or a dev hot update.
const installed = new WeakMap<Document, { css: string; sheet: CSSStyleSheet }>();

export function usePreviewTheme(active: Ref<boolean>, previewEdit?: Ref<TokenEdit | undefined>) {
  const store = useThemeBuilderStore();
  const result = shallowRef<{ css: string; compositions: CanvasSettings['compositions'] }>();
  const pending = ref(false);
  const error = ref('');
  const retry = ref(0);
  watch([() => store.config, active, retry, () => previewEdit?.value], (_, __, cleanup) => {
    if (!active.value) return;
    pending.value = true;
    error.value = '';
    const controller = new AbortController();
    const { signal } = controller;
    const timer = setTimeout(async () => {
      try {
        // A code draft is visible only in this iframe. Undo and autosave see applied edits only.
        const edit = previewEdit?.value;
        const config = edit ? JSON.parse(JSON.stringify(store.config)) : store.config;
        edit?.(config);
        const next = await requestService('preview', { config, prefix: dsPrefix }, signal);
        if (!signal.aborted) result.value = next;
      } catch (cause) {
        if (!signal.aborted) error.value = cause instanceof Error ? cause.message : String(cause);
      } finally {
        if (!signal.aborted) pending.value = false;
      }
    }, 100);
    cleanup(() => {
      controller.abort();
      clearTimeout(timer);
    });
  }, { immediate: true, deep: true });

  function apply(document: Document, density: string, platform: string, zoom: string) {
    const css = result.value?.css;
    const win = document.defaultView;
    if (!css || !win) return false;
    const current = installed.get(document);
    if (current?.css !== css) {
      const sheet = current?.sheet ?? new win.CSSStyleSheet();
      sheet.replaceSync(css);
      if (!current) document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
      installed.set(document, { css, sheet });
    }
    const root = document.documentElement;
    root.dataset.theme = store.previewAppearance;
    root.dataset.almaPreviewCanvas = '';
    root.dataset.density = density;
    root.dataset.platform = platform;
    root.style.colorScheme = store.previewMode;
    root.style.zoom = zoom;
    return true;
  }

  return { apply, result, pending, error, retry, compositions: computed(() => result.value?.compositions ?? []) };
}
