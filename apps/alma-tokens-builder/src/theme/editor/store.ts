import {activeTargets, resolveStates, type SettingsSection} from './projectInteraction';
import {copiedInstances,type ScopeCopy} from './themeScopes';
import type { Brand, StoredBrand } from './workbench/product/brand';
import { type ProjectSettings, createDraftStorage, projectId, projectDocument } from '../../draftStorage';
import { planAxisReference, applyAxisReference } from './axisRelink';
import { serializeTokenPath } from '../semanticPath';
import { getStrictContrastMode, contrastLevelFor } from './contrast';
import { shallowRef, computed, ref, watch, onScopeDispose, nextTick } from 'vue';
import { defineStore } from 'pinia';
import { colorPrimitiveName, ALMA_EXTENDED_SURFACE_ROOT, ALMA_SURFACE_MODEL_ROOT, type ThemeMode, type StepId, type SystemPresetId, type ThemeBuilderConfig } from './domain';

export { normalizeConfig, normalizeEditorConfig } from './normalizeConfig';
import {
  requestService,
  serviceMessage,
  type ThemeResult,
  type ProjectInfo,
  type ProjectEdit,
} from './services';
type HistoryEntry = { themeExtensions: ProjectSettings['themeExtensions'] } | { config: string } | { brand: StoredBrand | undefined; config?: string };
const snapshot = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
function systemPresetSlice(config: ThemeBuilderConfig): string {
  const { previewMode: _, starter: __, ...platform } = config.platform;
  return JSON.stringify({
    platform,
    foundations: config.foundations,
    typography: config.typography,
    colors: config.colors,
    themes: config.themes,
    components: config.components,
    opacity: config.opacity,
    axes: config.axes,
    relationships: config.relationships,
    composition: config.composition,
  });
}
export const useThemeBuilderStore = defineStore('theme-builder', () => {
  const storage = createDraftStorage();
  const projectName = ref('');
  const projectSettings = ref<ProjectSettings>({});
  const saveError = ref('');
  let revision = 0;
  const config = ref<ThemeBuilderConfig>() as import('vue').Ref<ThemeBuilderConfig>;
  const settingsSection=ref<SettingsSection>();
  function openSettings(section:SettingsSection='Platforms'){ settingsSection.value=section; }
  const saveDraft=ref(true);
  const project=computed(()=>config.value?.settings?.interaction);
  const previewTarget=ref('');
  const showInactive=ref(false);
  const overrideMode=ref(false);
  const activeTarget=computed(()=>project.value && previewTarget.value ? activeTargets(project.value,previewTarget.value)[0] : undefined);
  const editTarget=computed(()=>overrideMode.value ? activeTarget.value : undefined);
  watch(previewTarget,()=>{overrideMode.value=false;showInactive.value=false;},{flush:'sync'});
  watch(project,()=>{if(!activeTarget.value)previewTarget.value='';});
  function visibleStates(owner:string,contract:readonly string[],includeInactive=false){
    const {shared}=resolveStates(project.value,owner,contract,activeTarget.value?.id);
    if(!includeInactive)return shared;
    const {inactive}=resolveStates(project.value,owner,contract);
    return contract.filter(state=>shared.includes(state)||inactive.includes(state));
  }
  function targetValue(path:string,mode:ThemeMode,value?:string,kind:'cells'|'opacity'='cells'){
    const target=editTarget.value;
    if(!target||![ALMA_EXTENDED_SURFACE_ROOT,ALMA_SURFACE_MODEL_ROOT].some(root=>path.startsWith(root+'/')))return false;
    editTokens(()=>{
      const records=target.overrides[kind]??={};
      const pair=records[path]??={};
      if(value!==undefined)pair[mode]=value;
      else { delete pair[mode]; if(!Object.keys(pair).length)delete records[path]; }
    });
    return true;
  }
  function setSaveDraft(enabled:boolean){
    if(enabled===saveDraft.value)return;
    saveDraft.value=enabled;
    try{localStorage.setItem('alma.device.autosave',String(enabled));}catch{}
    if(enabled&&!projectId)persistSnapshot();
  }
  const systemPresets = shallowRef<ProjectInfo['presets']>([]);
  const step = ref<StepId>('platform'),
    previewAppearance = ref('light'),
    history = ref<HistoryEntry[]>([]),
    future = ref<HistoryEntry[]>([]),
    message = ref('Draft is ready');
  let restoring = false,
    systemPresetBaseline = '';
  function initialPreviewAppearance(value: ThemeBuilderConfig) {
    const selected = value.axes?.selection.appearance;
    return selected && selected !== 'light' && selected !== 'dark' && value.axes?.appearance[selected]
      ? selected
      : value.platform.previewMode;
  }
  const appearanceOptions = computed(() =>
    Object.values(config.value.axes!.appearance).map((mode) => ({ value: mode.id, label: mode.label })),
  );
  function appearanceForMode(mode: ThemeMode) {
    if (config.value.axes!.appearance[previewAppearance.value]?.colorMode === mode) return previewAppearance.value;
    return previewAppearance.value.startsWith('alma-frost-') ? `alma-frost-${mode}` : mode;
  }
  const previewMode = computed<ThemeMode>({
    get: () =>
      config.value.axes!.appearance[previewAppearance.value]?.colorMode ?? config.value.platform.previewMode,
    set: (mode) => { previewAppearance.value = appearanceForMode(mode); },
  });
  const strictMode = computed(() => getStrictContrastMode(config.value.themes)),
    contrastLevel = computed(() => contrastLevelFor(strictMode.value));
  const result = shallowRef<ThemeResult>();
  const generated = computed(() => result.value!.generated);
  const issues = computed(() => result.value?.issues ?? []);
  const validationErrors = computed(() => result.value?.validationErrors ?? []);
  const strictPolicyBaseline = computed(() => result.value!.strictPolicyBaseline);
  const typographyBaseline = computed(() => result.value!.typographyBaseline);
  const contrast = computed(() => result.value!.contrast);
  const ready = computed(() => !!result.value);
  const resetCount = computed(() => result.value!.resetCount);
  const defaults = computed(() => result.value!.defaults);
  const shapeWarnings = computed(() => result.value!.shapeWarnings);
  const validating = ref(true);
  const buildError = ref('');
  const retry = ref(0);
  function retryBuild() {
    if (!config.value) void restore();
    else retry.value++;
  }

  // Keep the current graph and the last destination for reversals. The opposite
  // mode inside a graph does not include the other appearance's own overrides.
  const graphs = new Map<string, ThemeResult>();
  const buildRevision = ref(0);
  let preparing: AbortController | undefined;
  let warm: { appearance: string; controller: AbortController; result: Promise<ThemeResult> } | undefined;
  function cancelWarmup() {
    warm?.controller.abort();
    warm = undefined;
  }
  function invalidate() {
    cancelWarmup();
    preparing?.abort();
    graphs.clear();
    buildRevision.value++;
  }
  watch([config, activeTarget, retry], invalidate, { deep: true });
  onScopeDispose(() => {
    cancelWarmup();
    preparing?.abort();
  });

  async function build(appearance: string, signal: AbortSignal) {
    const cached = graphs.get(appearance);
    if (cached) return cached;
    const next = await requestService('build', {
      config: config.value, appearance, targetId: activeTarget.value?.id,
    }, signal);
    signal.throwIfAborted();
    for (const id of graphs.keys()) if (id !== previewAppearance.value) graphs.delete(id);
    graphs.set(appearance, next);
    return next;
  }

  // Only warm the opposite mode once, when opening the Themes workspace.
  // Never run a speculative build on each token edit.
  function warmOppositeMode() {
    if (step.value !== 'themes' || preparing || validating.value || warm) return;
    const appearance = appearanceForMode(previewMode.value === 'light' ? 'dark' : 'light');
    if (!config.value.axes?.appearance[appearance] || graphs.has(appearance)) return;
    const controller = new AbortController();
    const result = build(appearance, controller.signal);
    warm = { appearance, controller, result };
    const clear = () => { if (warm?.controller === controller) warm = undefined; };
    // A failed speculative request is retried on explicit selection.
    void result.then(clear, clear);
  }

  // Prepare off the render path. The view transition callback publishes both
  // values in one Vue flush, without a second paint when the worker responds.
  async function prepareAppearance(appearance: string) {
    preparing?.abort();
    if (appearance === previewAppearance.value || !config.value.axes?.appearance[appearance]) return;
    const controller = preparing = new AbortController();
    const { signal } = controller;
    try {
      if (warm?.appearance !== appearance) cancelWarmup();
      const next = await (warm?.result ?? build(appearance, signal));
      if (signal.aborted) return;
      return () => {
        if (signal.aborted) return;
        result.value = next;
        previewAppearance.value = appearance;
      };
    } catch (cause) {
      if (!signal.aborted) buildError.value = serviceMessage(cause);
    }
  }

  watch(
    [buildRevision, previewAppearance],
    ([, appearance], _, onCleanup) => {
      if (!config.value) return;
      buildError.value = '';
      const cached = graphs.get(appearance);
      if (cached) {
        result.value = cached;
        validating.value = false;
        return;
      }
      const controller = new AbortController();
      validating.value = true;
      const timer = setTimeout(async () => {
        try {
          const next = await build(appearance, controller.signal);
          if (!controller.signal.aborted) result.value = next;
        } catch (cause) {
          if (!controller.signal.aborted) buildError.value = serviceMessage(cause);
        } finally {
          if (!controller.signal.aborted) validating.value = false;
        }
      }, result.value ? 120 : 0);
      onCleanup(() => {
        clearTimeout(timer);
        controller.abort();
      });
    },
    { immediate: true },
  );
  const validationCounts = computed(() => {
    const failed = validationErrors.value.filter((result) => result.status === 'fail').length;
    return { failed, unchecked: validationErrors.value.length - failed };
  });
  let previous = '',
    persistTimer: ReturnType<typeof setTimeout> | undefined;
  let pending = Promise.resolve();
  let unsaved = false;
  let settingsChanged = false;
  function persistSnapshot() {
    const value = snapshot(config.value);
    const settings = snapshot(projectSettings.value);
    settingsChanged = false;
    unsaved = true;
    const saving = pending.then(async () => {
      if (projectId) {
        revision = await storage.save(projectId, revision, projectDocument(value, settings));
        message.value = 'Project saved';
      } else {
        if (saveDraft.value) await storage.write(value, settings.brand, settings.themeExtensions);

        message.value = saveDraft.value ? 'Draft saved on this device' : 'Automatic saving is off';
      }
      saveError.value = '';
      if (pending === saving) unsaved = false;
    }).catch(error => {
      saveError.value = 'Could not save changes. ' + serviceMessage(error);
    });
    pending = saving;
  }
  function beforeUnload(event: BeforeUnloadEvent) {
    if (unsaved || persistTimer !== undefined) event.preventDefault();
  }
  if (projectId) {
    window.addEventListener('beforeunload', beforeUnload);
    onScopeDispose(() => window.removeEventListener('beforeunload', beforeUnload));
  }
  watch(projectId ? projectSettings : () => [projectSettings.value.brand, projectSettings.value.themeExtensions], () => {
    if (restoring) return;
    settingsChanged = true;
    schedulePersist();
  }, { deep: true, flush: 'sync' });
  async function showProjects() {
    commitPending();
    await pending;
    if (!unsaved) location.assign('?projects');
  }
  function resetSystemPresetBaseline() {
    systemPresetBaseline =
      config.value.systemPresetId && config.value.systemPresetId !== 'custom'
        ? systemPresetSlice(config.value)
        : '';
  }
  function writePending() {
    const raw = JSON.stringify(config.value);
    if (raw === previous) return settingsChanged ? persistSnapshot() : undefined;
    history.value.push({ config: previous });
    if (history.value.length > 50) history.value.shift();
    previous = raw;
    future.value = [];
    persistSnapshot();
  }
  function cancelPersist() {
    if (persistTimer !== undefined) {
      clearTimeout(persistTimer);
      persistTimer = undefined;
    }
  }
  function commitPending() {
    const pending = persistTimer !== undefined;
    cancelPersist();
    if (pending) writePending();
  }
  function schedulePersist() {
    cancelPersist();
    persistTimer = setTimeout(() => {
      persistTimer = undefined;
      writePending();
    }, 400);
  }
  watch(
    config,
    () => {
      if (restoring) return;
      if (
        config.value.systemPresetId &&
        config.value.systemPresetId !== 'custom' &&
        systemPresetBaseline &&
        systemPresetSlice(config.value) !== systemPresetBaseline
      ) {
        config.value.systemPresetId = 'custom';
        config.value.platform.starter = 'custom';
        systemPresetBaseline = '';
      }
      schedulePersist();
    },
    { deep: true, flush: 'post' },
  );
  async function readProject(id: string) {
    const project = await storage.openProject(id);
    const { document } = project;
    if (document.format !== 'alma.project' || document.version !== 1)
      throw new Error('Unsupported project version.');
    revision = project.revision;
    projectName.value = project.name;
    projectSettings.value = document.settings;
    return { version: 2 as const, config: document.config };
  }
  async function restore() {
    validating.value = true;
    buildError.value = '';
    try {
      restoring = true;
      const draft = projectId ? await readProject(projectId) : await storage.read().catch((error) => {
        message.value = 'Could not read the local draft: ' + serviceMessage(error);
        return undefined;
      });
      if (draft && 'themeExtensions' in draft) projectSettings.value.themeExtensions = draft.themeExtensions;
      if (draft && 'brand' in draft) projectSettings.value.brand = draft.brand;
      const initial = await requestService('initialize', { draft: draft && { version: draft.version, config: draft.config } });
      // Older projects kept Vue-only roles beside the draft. Promote bindings
      // backed by project seeds so appearance edits and exports share them.
      const extensions = projectSettings.value.themeExtensions;
      if (extensions?.roles) {
        const colors = initial.config.colors;
        const remaining = { ...extensions.roles };
        for (const [key, palette] of Object.entries(extensions.roles)) {
          const role = key.replaceAll('.', '/');
          const source = colors.sources.find(item => colorPrimitiveName(item.name) === palette);
          if (!source || Object.hasOwn(colors.roles ?? {}, role)) continue;
          (colors.roles ??= {})[role] = colorPrimitiveName(source.name);
          delete remaining[key];
        }
        projectSettings.value.themeExtensions = { ...extensions, roles: remaining };
      }
      config.value = initial.config;
      if(!projectId){
        saveDraft.value=initial.config.settings?.persistLocalConfig!==false;
        try{
          const saved=localStorage.getItem('alma.device.autosave');
          if(saved!==null)saveDraft.value=saved==='true';
          else localStorage.setItem('alma.device.autosave',String(saveDraft.value));
        }catch{}
      }
      systemPresets.value = initial.presets;
      previewAppearance.value = initialPreviewAppearance(config.value);
      previous = JSON.stringify(config.value);
      resetSystemPresetBaseline();
      await nextTick();
      if (draft) message.value = projectId ? 'Project loaded' : 'Saved draft restored';
      if (initial.migrated && (projectId || saveDraft.value)) persistSnapshot();
    } catch (error) {
      buildError.value = serviceMessage(error);
      validating.value = false;
    } finally {
      restoring = false;
    }
  }
  void restore();
  function apply(raw: string) {
    restoring = true;
    config.value = JSON.parse(raw);
    previewAppearance.value = initialPreviewAppearance(config.value);
    previous = JSON.stringify(config.value);
    resetSystemPresetBaseline();
    restoring = false;
    persistSnapshot();
  }
  // Canvas edits share chronological undo with token edits. They never reset
  // appearance, invalidate the worker or copy an entire token graph per drag.
  let typingKey: string | undefined;
  let typedAt = 0;
  function editBrand(brand: Brand, field?: string, materials?: import('@alma-tokens/tokens/materials').MaterialConfig, duplicate?:ScopeCopy, nextScopes?:import('./themeScopes').ThemeScopes) {
    const scopes=config.value.themes.default?.scopes;
    const instances=scopes && duplicate && copiedInstances(scopes,duplicate);
    if (field === undefined || field !== typingKey || Date.now() - typedAt > 900) {
      if (persistTimer !== undefined && previous !== JSON.stringify(config.value)) commitPending();
      history.value.push({ brand: projectSettings.value.brand, ...(materials || instances || nextScopes ? { config: JSON.stringify(config.value) } : {}) });
      if (materials || instances || nextScopes) {
        if (nextScopes) (config.value.themes.default??={}).scopes=nextScopes;
        if (scopes && instances) scopes.instances=instances;
        if (materials) config.value.themes.surfaceMaterials = materials;
        previous = JSON.stringify(config.value);
      }
      if (history.value.length > 50) history.value.shift();
    }
    typingKey = field;
    typedAt = Date.now();
    future.value = [];
    projectSettings.value.brand = { ...brand, kitRevision: 1 };
  }
  function editThemeExtensions(value: ProjectSettings['themeExtensions']) {
    commitPending();
    history.value.push({ themeExtensions: projectSettings.value.themeExtensions });
    if (history.value.length > 50) history.value.shift();
    future.value = [];
    projectSettings.value.themeExtensions = value;
  }
  function restoreEntry(direction: 'undo' | 'redo') {
    typingKey = undefined;
    commitPending();
    const [from, to] = direction === 'undo' ? [history.value, future.value] : [future.value, history.value];
    const entry = from.pop();
    if (!entry) return;
    if ('themeExtensions' in entry) {
      to.push({ themeExtensions: projectSettings.value.themeExtensions });
      projectSettings.value.themeExtensions = entry.themeExtensions;
    } else if ('brand' in entry) {
      to.push({ brand: projectSettings.value.brand, ...(entry.config ? { config: JSON.stringify(config.value) } : {}) });
      projectSettings.value.brand = entry.brand;
      if (entry.config) apply(entry.config);
    } else {
      to.push({ config: JSON.stringify(config.value) });
      apply(entry.config);
    }
  }
  function undo() { restoreEntry('undo'); }
  function redo() { restoreEntry('redo'); }
  let editRevision = 0;
  let editController: AbortController | undefined;
  const editError = ref('');
  async function applyProjectEdit(edit: ProjectEdit) {
    const revision = ++editRevision;
    editController?.abort();
    editController = new AbortController();
    const before = JSON.stringify(config.value);
    editError.value = '';
    try {
      const next = await requestService('edit', { config: config.value, edit }, editController.signal);
      if (revision !== editRevision) return false;
      if (before !== JSON.stringify(config.value)) throw new Error('The project changed. Retry this edit.');
      if (edit.kind === 'preset') {
        commitPending();
        writePending();
        config.value = next;
        previewAppearance.value = initialPreviewAppearance(next);
        resetSystemPresetBaseline();
        writePending();
      } else
        editTokens(() => {
          config.value = next;
        });
      return true;
    } catch (error) {
      if (revision === editRevision) editError.value = serviceMessage(error);
      return false;
    }
  }
  function applySystemPreset(id: SystemPresetId) {
    return applyProjectEdit({ kind: 'preset', id });
  }
  function relinkBranch(
    target: string,
    source: string,
    replaceOverrides = false,
    keyMap: Record<string, string> = {},
  ) {
    const plan = planAxisReference(
      config.value,
      generated.value.canonicalTheme,
      generated.value.components,
      target,
      source,
      replaceOverrides,
      keyMap,
    );
    if (plan.error || !plan.changes.length) return plan;
    commitPending();
    writePending();
    applyAxisReference(config.value, plan);
    config.value.systemPresetId = 'custom';
    config.value.platform.starter = 'custom';
    systemPresetBaseline = '';
    // Commit immediately: the branch operation is isolated from preceding/following edits.
    writePending();
    return plan;
  }
  function editTokens(mutate: () => void) {
    commitPending();
    writePending();
    mutate();
    if (
      config.value.systemPresetId &&
      config.value.systemPresetId !== 'custom' &&
      systemPresetBaseline &&
      systemPresetSlice(config.value) !== systemPresetBaseline
    ) {
      config.value.systemPresetId = 'custom';
      config.value.platform.starter = 'custom';
      systemPresetBaseline = '';
    }
    writePending();
  }
  function replaceEditableConfig(next: ThemeBuilderConfig) {
    commitPending();
    writePending();
    const normalized = snapshot(next);
    restoring = true;
    config.value = normalized;
    previewMode.value = normalized.platform.previewMode;
    resetSystemPresetBaseline();
    restoring = false;
    writePending();
  }

  const displayPath = (path: string) =>
    serializeTokenPath(path, config.value.settings?.includeSemanticAxis !== false);
  onScopeDispose(() => {
    editRevision++;
    editController?.abort();
    commitPending();
  });
  return {
    settingsSection,openSettings,saveDraft,setSaveDraft,project,previewTarget,activeTarget,editTarget,overrideMode,showInactive,visibleStates,targetValue,
    projectName, projectSettings, editThemeExtensions, editBrand, showProjects, saveError, retrySave: persistSnapshot,
    resetCount,
    defaults,
    shapeWarnings,
    systemPresets,
    applyProjectEdit,
    editError,
    ready,
    buildError,
    retryBuild,
    typographyBaseline,
    displayPath,
    contrast,
    validationErrors,
    validationCounts,
    strictMode,
    contrastLevel,
    strictPolicyBaseline,
    step,
    config,
    previewMode,
    previewAppearance,
    appearanceForMode,
    prepareAppearance,
    warmOppositeMode,
    appearanceOptions,
    generated,
    issues,
    validating,
    message,
    history,
    future,
    applySystemPreset,
    relinkBranch,
    editTokens,
    replaceEditableConfig,
    commitPending,
    undo,
    redo,
  };
});
