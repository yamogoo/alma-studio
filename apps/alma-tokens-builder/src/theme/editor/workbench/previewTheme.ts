import {mountProject,type RuntimeModel} from '../projectRuntime.js';
import { computed, ref, shallowRef, watch, type Ref } from 'vue';
import { dsPrefix } from '@alma-tokens/ds-vue';
import { requestService } from '../services';
import { useRuntimeColors } from './useRuntimeColors';
import { useWorkspaceTheme } from '../workspaceTheme';
import { useThemeBuilderStore } from '../store';
import type { CanvasSettings } from './catalog/canvasContract';
import type { TokenEdit } from './tokenCode';

// The workspace and the embedded UI kit load independently. A constructed sheet
// belongs to its iframe document and cascades after all linked/injected styles,
// including the runtime profile loaded by a late import or a dev hot update.
type Installed = { css: string; sheet: CSSStyleSheet };
const installed = new WeakMap<Document, Map<string,Installed>>();

export function usePreviewTheme(active: Ref<boolean>, previewEdit?: Ref<TokenEdit | undefined>) {
  const store = useThemeBuilderStore();
  const workspaceTheme = useWorkspaceTheme();
  const colors = useRuntimeColors();
  const scopes=new WeakMap<Document,{model:RuntimeModel;controller:ReturnType<typeof mountProject>}>();
  const result = shallowRef<{ runtime?:RuntimeModel;css: string; sheets: {id:string; css:string}[]; compositions: CanvasSettings['compositions'] }>();
  const pending = ref(false);
  const error = ref('');
  const retry = ref(0);
  watch([() => store.config, () => store.activeTarget?.id, active, retry, () => previewEdit?.value], (_, __, cleanup) => {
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
        const next = await requestService('preview', { config, prefix: dsPrefix, targetId:store.activeTarget?.id }, signal);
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
    const previous = installed.get(document) ?? new Map<string,Installed>();
    const next = new Map<string,Installed>();
    for (const entry of [{id:'',css}, ...result.value!.sheets]) {
      const current = previous.get(entry.id);
      const sheet = current?.sheet ?? new win.CSSStyleSheet();
      if (current?.css !== entry.css) sheet.replaceSync(entry.css);
      next.set(entry.id,{css:entry.css,sheet});
    }
    const oldSheets = [...previous.values()].map(entry=>entry.sheet);
    const sheets = [...next.values()].map(entry=>entry.sheet);
    if (sheets.length !== oldSheets.length || sheets.some((sheet,i)=>sheet!==oldSheets[i])) {
      document.adoptedStyleSheets = [...document.adoptedStyleSheets.filter(sheet=>!oldSheets.includes(sheet)), ...sheets];
    }
    installed.set(document,next);
    const root = document.documentElement;
    const current=scopes.get(document);
    const model=result.value?.runtime;
    if(current?.model!==model){
      current?.controller.dispose();
      scopes.delete(document);
    }
    // The workspace owns this switch, including the iframe in its capture.
    // Commit the project palette before the runtime observer can start a blend.
    if (root.dataset.theme !== store.previewAppearance) {
      workspaceTheme.includePreview(root);
      if (current && current.model === model) current.controller.switchTheme(store.previewAppearance, true);
      if (root.dataset.theme !== store.previewAppearance) root.dataset.theme = store.previewAppearance;
    }
    if(model&&current?.model!==model){
      const controller=mountProject(root,model);
      scopes.set(document,{model,controller});
    }
    root.dataset.almaPreviewCanvas = '';
    root.dataset.density = density;
    root.dataset.platform = platform;
    root.style.colorScheme = store.previewMode;
    root.style.zoom = zoom;
    colors.attach(root);
    return true;
  }

  return { colors, apply, result, pending, error, retry, compositions: computed(() => result.value?.compositions ?? []) };
}
