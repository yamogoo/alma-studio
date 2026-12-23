import { computed, onScopeDispose, shallowRef, watch } from 'vue';
import { createColorRuntime, type ColorChange, type ColorPatch } from '@alma-tokens/colors';
import { dsPrefix } from '@alma-tokens/ds-vue';
import { useThemeBuilderStore } from '../store';
import { applyColorChanges, colorManifest } from '../runtimeColors';

// Editor sessions have one store per loaded project. This never enters the draft or undo snapshots.
const sessions = new WeakMap<object,Record<string,ColorChange>>();
export function useRuntimeColors() {
  const store = useThemeBuilderStore();
  const manifests = computed(() => {
    const colors = store.config.colors;
    const light = colorManifest(colors, dsPrefix, undefined, 'light');
    const dark = colors.light || colors.dark ? colorManifest(colors, dsPrefix, undefined, 'dark') : light;
    return { light, dark };
  });
  const manifest = shallowRef(manifests.value[store.previewMode]);
  const changes = shallowRef<Record<string,ColorChange>>({});
  const targets = new Set<HTMLElement>();
  let runtime = createColorRuntime({manifest:manifest.value});
  let pending: ColorPatch = Object.create(null);
  let frame = 0;
  function detach(target: HTMLElement) {
    targets.delete(target);
    runtime.detach(target);
  }
  function attach(target: HTMLElement) {
    if (targets.has(target)) return;
    targets.add(target);
    runtime.attach(target);
    if (target.ownerDocument !== document)
      target.ownerDocument.defaultView?.addEventListener('pagehide', () => detach(target), {once:true});
  }
  function refresh() {
    changes.value = runtime.getChanges();
    sessions.set(store,changes.value);
  }
  function connect() {
    const m = manifest.value;
    runtime.update(Object.fromEntries(Object.entries(sessions.get(store) ?? {}).filter(([id,value]) =>
      Object.hasOwn(m.roles,id) && (!value.seedId || m.seeds[value.seedId]?.hex.toUpperCase() === value.hex))));
    targets.forEach(target=>runtime.attach(target));
    runtime.subscribe(refresh);
    refresh();
  }
  connect();
  function flush() {
    cancelAnimationFrame(frame);
    frame = 0;
    const patch = pending;
    pending = Object.create(null);
    runtime.update(patch);
  }
  function queue(id: string, change: ColorChange | null) {
    pending[id] = change;
    if (!frame) frame = requestAnimationFrame(flush);
  }
  function resetAll() {
    cancelAnimationFrame(frame);
    frame = 0;
    pending = Object.create(null);
    runtime.resetAll();
  }
  watch(() => manifests.value[store.previewMode], next => {
    flush();
    runtime.destroy();
    manifest.value = next;
    runtime = createColorRuntime({manifest:next});
    connect();
  });
  function apply() {
    flush();
    const colors = applyColorChanges(store.config,manifest.value,runtime.getChanges(),store.previewMode);
    store.editTokens(() => { store.config.colors = colors; });
    resetAll();
  }
  onScopeDispose(() => {
    flush();
    runtime.destroy();
    targets.clear();
  });
  return { manifest, changes, attach, detach, queue, flush, apply, resetAll, scale: (id:string) => runtime.getScale(id) };
}
export type RuntimeColors = ReturnType<typeof useRuntimeColors>;
