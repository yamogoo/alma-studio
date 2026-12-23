<script setup lang="ts">
import {useWorkspaceTheme} from '../workspaceTheme';
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, provide, ref, shallowRef, watch } from 'vue';
import { Button, CodeIcon, Dialog, IconButton, MenuStackedIcon, SearchInput, Text } from '@alma-tokens/ds-vue';
import type { TokenEdit } from '../workbench/tokenCode';
import EnumTokenCell from '../components/token-editor/EnumTokenCell.vue';
import { readTokenFile } from '../importSafety';
import { useThemeBuilderStore } from '../store';
import type { PlatformModeId } from '../themeAxes';
import RuntimeColors from '../workbench/RuntimeColors.vue';
import { usePreviewTheme } from '../workbench/previewTheme';
import { catalogEntries, catalogGroups, type CatalogId } from '../workbench/catalog/entries';
import BrandSheets from '../workbench/product/BrandSheets.vue';
import { componentOrigin, type OriginTarget } from '../workbench/componentOrigin';
import BrandLibrary from '../workbench/product/BrandLibrary.vue';
import ProductInspector from '../workbench/product/contracts/ProductInspector.vue';
import { productRules, productDelivery } from '../workbench/product/contracts/productRules';
import { resolveProduct, type Environment, type Pilot } from '@alma-tokens/core-tokens/product';
import {useScopeColors} from '../useScopeColors';
import type {ScopeCopy} from '../themeScopes';
import {scopeInput} from '../workbench/product/contracts/scopeContext';
import BrandInspector from '../workbench/product/BrandInspector.vue';
import SectionInspector from '../workbench/product/SectionInspector.vue';
import { resolveGeometryToken } from '../tokenArchitecture';
import { materialDocument, materialMarkdown } from '../materials';
import { presets, type MaterialConfig } from '@alma-tokens/tokens/materials';
import { examples, floatingToolbar } from '../workbench/product/contracts/examples';
import { activeComponent, activeVariant } from '../workbench/product/canvasSelection';
import { changeComponent, componentEditor, type ComponentChange } from '../workbench/product/canvasEditing';
import SlotPicker from '../workbench/product/SlotPicker.vue';
import { slotScope } from '../workbench/product/slotSize';
import { clipboardCommand, componentClipboard, pasteInSlot, pasteItem, pasteOptions, pasteSlot, replaceVariant, selectedClip, withoutVariant, type ClipboardCommand, type ComponentClip } from '../workbench/product/clipboard';
import { isInitialControl, slotsByComponent } from '../workbench/product/slots';
import { compositionClip, pasteIntoComposition, promote } from '../workbench/product/contracts/canvas';
import { agent, instructions, pack } from '../workbench/product/contracts/document';
import { kitProduct, kitId as contractId } from '../workbench/product/contracts/publication';
import FacetMapDialog from '../workbench/product/contracts/FacetMapDialog.vue';
import { mappingTypescript } from '../workbench/product/contracts/mappingExport';
import { themePatch, variants, withMaterials } from '../workbench/product/contracts/catalog';
import { previewCall } from '../workbench/product/contracts/componentApi';
import { accepts, address, componentApi, copy, emptyProduct, get, mergeLayer, type Call, type Context, type Definition, type Product, type Values } from '../workbench/product/contracts/model';
import { resolve } from '../workbench/product/contracts/resolve';
import { productCatalog, stateColumns, newCardChild, newComponent, readProduct, starterBrand, newGroup, newSection, upgradeBrand } from '../workbench/product/axes';
import { moveSection, nextCell, validSectionSize } from '../workbench/product/grid';
import { appendCardChild, brandMarkdown, cardParts, componentAt, entries, liveItem, removeChild, slotList, slotStep, variantAt, variantCount, type CardPart, type CardPath, groupTitle, partLabel, projectSheets, itemName, orderedSections, sectionItems, type BrandGroup, type Brand, type BrandItem, type BrandSection, type BrandSheet } from '../workbench/product/brand';
import type { CanvasAction, CanvasSelection, ProductScene } from '../workbench/catalog/canvasContract';
import { kitEntries, kitKey, type KitPatch } from '../workbench/kitComposition';
import {durationTokens} from '../workbench/motion/rules';
import ComponentWorkbenchView from './ComponentWorkbenchView.vue';
import { editorModes, kitContext, kitOverview } from '../workspaceNavigation';
import { readWorkbenchPreferences } from '../workbench/specifications';

defineProps<{ showParameters?: boolean }>();
const emit = defineEmits<{ navigated: []; openParameters: [] }>();

import {activeTargets,sizeLabel} from '../projectInteraction';
const workspaceTheme = useWorkspaceTheme();
const store = useThemeBuilderStore();
const targets=computed(()=>store.project&&store.project.output!=='Legacy'?activeTargets(store.project):[]);
const targetChoices=computed(()=>[{value:'shared',label:'Shared'},...targets.value.map(t=>({value:t.id,label:t.name+' · '+sizeLabel(t)}))]);
const matrixColumns=computed(()=>Object.fromEntries(Object.entries(stateColumns).map(([owner,columns])=>
 [owner,columns.filter(col=>store.visibleStates(owner,[col.label]).length)])));
provide('alma:motion-durations',computed(()=>durationTokens(store.generated.foundations)));
const iframe = ref<HTMLIFrameElement>();
const mode = ref<typeof editorModes[number]['id']>('canvas');
const kitId = ref<CatalogId>();
const lastComponent = ref(readWorkbenchPreferences().id);
const workbench = ref<InstanceType<typeof ComponentWorkbenchView>>();
const editorLocation = computed(() => mode.value !== 'kit' ? mode.value
  : kitId.value ? kitContext(kitId.value) : kitOverview);

async function navigate(id: string, variant?: Values) {
  // The tab resumes a component. History stores the exact component or gallery destination.
  const component = id === 'kit' ? lastComponent.value : catalogEntries.find(item => kitContext(item.id) === id)?.id;
  const nextMode = component || id === kitOverview ? 'kit' : editorModes.find(item => item.id === id)?.id;
  if (!nextMode) return;
  const enteringDetail = !kitId.value && !!component;
  kitId.value = component;
  if (component) lastComponent.value = component;
  mode.value = nextMode;
  interactive.value = false;
  panel.value = '';
  await nextTick();
  if (variant) workbench.value?.applyCanvasVariant(variant);
  if (enteringDetail) workbench.value?.focusHeading();
}

// Only user actions push history. Replaying Previous/Next uses navigate directly.
function visit(id: string, variant?: Values) {
  void navigate(id, variant);
  emit('navigated');
}
defineExpose({
  selection: editorLocation,
  navigate,
  preview: computed(() => kitId.value ? workbench.value?.preview : undefined),
});
const starter = starterBrand();
const brandExtensions = computed(() => {
  const brand = store.projectSettings.brand;
  return brand?.version === 3 && brand.$extensions !== undefined ? { $extensions: brand.$extensions } : {};
});
const sheets = computed(() => projectSheets(store.projectSettings.brand && upgradeBrand(store.projectSettings.brand), starter));
const kitCompositions = computed(() => kitEntries(brandExtensions.value.$extensions?.[kitKey]));
function editKit(id: CatalogId, patch?: KitPatch, field?: string) {
  const next = { ...kitCompositions.value };
  if (patch) next[id] = { ...kitEntries(next[id]), ...patch };
  else delete next[id];
  const extensions = { ...brandExtensions.value.$extensions, [kitKey]: next };
  store.editBrand({ version: 3, $extensions: extensions, product: product.value, sheets: sheets.value },
    field && 'uiKit/' + id + '/' + field);
}
const sheetId = ref('');
const sheet = computed(() => sheets.value.find(row => row.id === sheetId.value) ?? sheets.value[0]);
const sections = computed(() => sheet.value.sections);
const items = computed(() => sections.value.flatMap(sectionItems));
const destination = ref('');
const groups = computed(() => sections.value.flatMap(section => section.groups));
const target = computed(() => groups.value.find(group => group.id === destination.value));
const title = computed(() => store.projectName || 'Brand guidelines');
const selected = ref(items.value[0]?.id ?? '');
const current = computed(() => items.value.find(row => row.id === selected.value));
const currentGroup = computed(() => groups.value.find(group => group.items.some(item => item.id === selected.value)));
const selectedSection = computed(() => sections.value.find(section => section.id === selected.value));
const currentSection = computed(() => selectedSection.value ?? sections.value.find(section => section.groups.some(group => group.id === currentGroup.value?.id)));
const interactive = ref(false);
const reveal = ref(0);
const view = ref<HTMLElement>();
const library = ref<InstanceType<typeof BrandLibrary>>();
const inspector = ref<InstanceType<typeof BrandInspector>>();
const sectionInspector = ref<InstanceType<typeof SectionInspector>>();
const compact = ref(false);
const panel = ref<'kit' | 'inspector' | ''>('');
const showKit = ref(true);
const editable = computed(() => mode.value === 'canvas' && !interactive.value);
const colors = computed(() => store.generated.colors.map(({ name, hex }) => ({ name, hex })));
const product = computed(() => {
  const saved = store.projectSettings.brand;
  return (saved?.version === 3 && saved.product) || emptyProduct();
});
const layer = computed(() => mergeLayer(product.value));
function origin(target: OriginTarget) {
  const rules = store.config.components.recipeOverrides?.appearances[store.previewAppearance];
  const local = 'kit' in target && rules
    ? Object.entries(rules).find(([key]) => key.toLowerCase() === target.kit.toLowerCase())?.[1]?.length : 0;
  return componentOrigin(target, product.value, layer.value, kitCompositions.value, local);
}
const definitions = computed(() => Object.values(layer.value.definitions));
const trials = ref<Record<string, Call>>({});
// Interaction is transient and scoped to one rendered instance. Leaving
// Interact restores exactly the designer's original preview inputs.
const interactions = ref<Record<string, Record<string, Record<string, string>>>>({});
const propPins = ref<Record<string, Values>>({});
watch([mode, interactive, sheetId], () => {
  interactions.value = {};
  propPins.value = {};
});
function instanceCall(id: string, definitionId: string) {
  const scopes = interactions.value[id];
  const pins = propPins.value[id];
  const api = apis.value[definitionId];
  if (!api) return;
  const clean = previewCall(api, trials.value[id]);
  if (!scopes && !pins) return clean;
  const call = copy(clean);
  for (const [scope, changes] of Object.entries(scopes ?? {})) {
    let current: Pick<Call, 'state' | 'children'> = call;
    for (const part of scope.split('/').slice(1)) current = (current.children ??= {})[part] ??= {};
    Object.assign(current.state ??= {}, changes);
  }
  // Explicit pins win over live pointer/keyboard events. Auto releases a pin
  // without losing the host state, including text presence in a search field.
  for (const [key, value] of Object.entries(pins ?? {})) {
    const facet = api.facets[key];
    if (!facet || facet.private || facet.compute || !accepts(facet, value)) continue;
    const bag = facet.state ? 'state' : 'props';
    (call[bag] ??= {})[key] = value;
  }
  return call;
}
const outputs = ref<Record<string, string>>({});
const dimensions = computed(() => {
  const { components, foundations } = store.generated;
  const result: Record<string, number> = {};
  for (const token of components.filter(t => t.id.includes('/archetypes/icon/size/'))) {
    try { result[token.id] = resolveGeometryToken(components, foundations, token.id, density.value); }
    catch { /* A saved reference will report a missing token. */ }
  }
  return result;
});
const materialConfig = computed(() => store.config.themes.surfaceMaterials);
const context = computed<Context>(() => ({ surfaceMaterials: materialConfig.value, catalog: withMaterials(productCatalog, materialConfig.value), variants: variants(sheets.value), dimensions: dimensions.value,
  density: density.value, colorMode: store.previewMode, appearance: store.previewAppearance }));
const trialEnvironment = ref<Environment>({ viewport: window.innerWidth, container: 320, touch: true, pointer: true,
  keyboard: true, hover: true, supported: ['Sheet','Popover'] });
const environment = computed(() => ({ ...trialEnvironment.value, platform: platform.value, density: density.value, appearance: store.previewAppearance }));
const rules = computed(() => {
  if (!['desktop','ios','web','hmi'].includes(store.config.foundations.profile ?? 'web')) return;
  return productRules(store.config, store.generated, product.value);
});
const pilots: Record<string, Pilot> = { button: 'Button', input: 'Input', select: 'Select' };
const allSheets = computed(() => mode.value === 'docs' || mode.value === 'matrices');
const apis = computed(() => Object.fromEntries(definitions.value.map(d => [d.id, componentApi(d, context.value)])));
const mapping = shallowRef<{ itemId?:string; product: Product; id: string; creating: boolean; call: Call; pinned?: boolean }>();
const scoped=useScopeColors(()=>!!mapping.value?.itemId);
const productScene = computed(() => {
  if (!product.value.responsive && !definitions.value.length && !Object.keys(layer.value.defaults).length) return {};
  const docs = mode.value === 'docs';
  const components = (allSheets.value ? sheets.value.flatMap(s => s.sections.flatMap(sectionItems)) : items.value)
    .filter(i => i.definitionId);
  const calls = Object.fromEntries(components.map(i => [i.id, instanceCall(i.id, i.definitionId!)]));
  const scopeData=store.config.themes.default?.scopes?scoped.data.value:undefined;
  const instances = Object.fromEntries(components.map(i => [i.id, resolve(product.value, context.value, i.definitionId!, calls[i.id],scopeInput(scopeData,i.id))]));
  const variantSource = mode.value === 'canvas' && components.length ? { product: product.value, context: context.value, calls, scopeData } : undefined;
  const defaults = Object.fromEntries(Object.entries(layer.value.defaults).map(([key, patch]) => [key,
    Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, typeof v === 'object' ? dimensions.value[v.token] : v]))]));
  if (product.value.responsive && rules.value) {
    try {
      const result = resolveProduct(rules.value, environment.value);
      defaults.select = { ...defaults.select, presentation: result.components.Select.presentation };
    } catch { /* A conflicting draft stays editable in the inspector. */ }
  }
  return { definitions: apis.value, instances, variantSource, defaults, instructions: docs ? Object.fromEntries(definitions.value.map(d =>
    [d.id, instructions(product.value, context.value, d).markdown])) : undefined };
});
function saveProduct(next: Product,duplicate?:ScopeCopy) {
  store.editBrand({ version: 3, ...brandExtensions.value, sheets: sheets.value, product: next },undefined,undefined,duplicate);
}
function goToSource(target: OriginTarget) {
  if ('kit' in target) return visit(kitContext(target.kit));
  const { definition: id, pinned } = target;
  const draft = copy(product.value);
  if (pinned && draft.extends) {
    draft.definitions = copy(draft.extends.definitions);
    draft.overrides = {};
    draft.defaults = {};
  }
  draft.definitions[id] ??= copy(layer.value.definitions[id]);
  mapping.value = { product: draft, id, pinned, creating: false, call: {} };
}
function openKitMap(component: CatalogId) {
  mapping.value = { product: copy(kitProduct(product.value, context.value, component)), id: contractId(component), creating: false, call: {} };
}
function openMap() {
  const item = current.value;
  if (!item) return;
  const draft = copy(product.value);
  if (item.definitionId) {
    const id = item.definitionId;
    draft.definitions[id] ??= copy(layer.value.definitions[id]);
    mapping.value = { itemId:item.id,product: draft, id, creating: false, call: trials.value[item.id] ?? {} };
    return;
  }
  const source = selectedClip(item, selection.value).item;
  const d = promote(draft, source);
  d.name = (source.name.trim() || entries.get(source.component)!.label) + ' component';
  mapping.value = { product: draft, id: d.id, creating: true, call: {} };
}
function applyMap(next: Product,scopes?:import('../themeScopes').ThemeScopes) {
  const session = mapping.value;
  const group = currentGroup.value;
  if (!session) return;
  mapping.value = undefined;
  if (!session.creating) {
    if(!scopes)return saveProduct(next);
    return store.editBrand({version:3,...brandExtensions.value,sheets:sheets.value,product:next},undefined,undefined,undefined,scopes);
  }
  if (!group) return;
  const d = next.definitions[session.id];
  const item: BrandItem = { id: crypto.randomUUID(), definitionId: d.id, component: d.parts[0].component as CatalogId,
    name: d.name, annotation: '', axes: {} };
  const updated = copy(sheets.value);
  const items = updated.flatMap(s => s.sections).flatMap(s => s.groups).find(g => g.id === group.id)!.items;
  items.splice(items.findIndex(row => row.id === selected.value) + 1, 0, item);
  store.editBrand({ version: 3, ...brandExtensions.value, sheets: updated, product: next });
  select(item.id, true);
}
function compose(id?: string) {
  const next = copy(product.value);
  let defs: Definition[];
  if (id === 'addFloatingToolbar') {
    const demo = floatingToolbar(['none', ...Object.keys(presets(materialConfig.value ?? {}))]);
    Object.assign(next.definitions, demo.definitions);
    Object.assign(next.overrides, demo.overrides);
    defs = Object.values(demo.definitions);
  } else if (id === 'examples') {
    const demo = examples();
    if (Object.keys(demo.definitions).some(k => layer.value.definitions[k])) return;
    Object.assign(next.definitions, demo.definitions);
    Object.assign(next.overrides, demo.overrides);
    next.defaults.input = { ...demo.defaults.input, ...next.defaults.input };
    defs = Object.values(demo.definitions);
  } else if (id) defs = [layer.value.definitions[id]];
  else if (current.value) defs = [promote(next, current.value)];
  else return;
  const rows = id === 'examples' ? [] : [...sections.value];
  let first = '';
  for (const d of defs) {
    const component = d.parts[0]?.component as CatalogId;
    const item: BrandItem = { component: productCatalog[component] ? component : 'inline', definitionId: d.id,
      id: crypto.randomUUID(), name: d.name, annotation: '', axes: {} };
    first ||= item.id;
    rows.push({ ...newSection(item, nextCell(rows)), title: d.name, description: 'ProductDS', groups: [newGroup(item, 'Preview')] });
  }
  const demoSheet = { id: crypto.randomUUID(), title: 'Compositions', sections: rows };
  const updated = id === 'examples' ? [...sheets.value, demoSheet] :
    sheets.value.map(row => row.id === sheet.value.id ? { ...row, sections: rows } : row);
  store.editBrand({ version: 3, ...brandExtensions.value, sheets: updated, product: next });
  if (id === 'examples') openSheet(demoSheet.id);
  select(first, true);
}
const selection = shallowRef<CanvasSelection>({});
const textRequest = ref(0);
const editor = computed(() => editable.value && current.value
  ? componentEditor(current.value, selection.value, productScene.value.defaults) : undefined);
const scene = computed<ProductScene>(() => ({
  ...productScene.value,
  propPins: interactive.value ? propPins.value : undefined,
  editor: editor.value,
  textRequest: textRequest.value,
  sheets: allSheets.value ? sheets.value : [sheet.value],
  matrix: mode.value === 'matrices' ? { columns: matrixColumns.value, variant: selection.value.variant ?? 0 } : undefined,
  colors: mode.value === 'docs' || items.value.some(item => item.component === 'palettePreview') ? colors.value : [],
  title: title.value, interactive: interactive.value, selected: selected.value, selection: selection.value, reveal: reveal.value,
}));

watch(currentSection, value => {
  if (!value && panel.value === 'inspector') panel.value = '';
});
const clip = shallowRef<ComponentClip>();
provide(componentClipboard, clip);
function select(id: string, focus = false, details: typeof selection.value = {}) {
  selection.value = details;
  destination.value = '';
  selected.value = id;
  if (focus) reveal.value++;
  panel.value = id ? 'inspector' : '';
}
function selectPart(id: string) {
  const item = current.value;
  if (!item) return;
  if (!item.definitionId) {
    const next = copy(product.value);
    const d = promote(next, item);
    const updated = copy(sheets.value);
    const target = updated.flatMap(s => s.sections).flatMap(sectionItems).find(row => row.id === item.id)!;
    target.definitionId = d.id;
    target.axes = {};
    delete target.slots;
    store.editBrand({ version: 3, ...brandExtensions.value, sheets: updated, product: next });
  }
  select(item.id, true, { compositionPart: id });
  nextTick(() => inspector.value?.contract?.jump(id, false));
}
function openSheet(id: string) {
  sheetId.value = id;
  select(items.value[0]?.id ?? '');
  panel.value = '';
  reveal.value = 0;
}
function saveSheets(next: BrandSheet[], id: string) {
  store.editBrand({ version: 3, ...brandExtensions.value, product: product.value, sheets: next });
  if (sheet.value.id !== id || !currentSection.value) openSheet(id);
}
function moveToSheet(id: string) {
  const section = currentSection.value;
  const to = sheets.value.find(row => row.id === id);
  if (!section || !to || to.id === sheet.value.id) return;
  const next = sheets.value.map(row => {
    if (row === sheet.value) return { ...row, sections: row.sections.filter(entry => entry.id !== section.id) };
    if (row === to) return { ...row, sections: [...row.sections, { ...section, ...nextCell(row.sections) }] };
    return row;
  });
  const item = selected.value;
  saveSheets(next, id);
  select(item, true);
}
function commit(next: BrandSection[], field?: string,duplicate?:ScopeCopy) {
  store.editBrand({ version: 3, ...brandExtensions.value, product: product.value, sheets: sheets.value.map(row =>
    row.id === sheet.value.id ? { ...row, sections: next } : row) }, field,undefined,duplicate);
}
function editSection(section: BrandSection, field?: string,duplicate?:ScopeCopy) {
  commit(sections.value.map(row => row.id === section.id ? section : row), field && section.id + '/' + field,duplicate);
}
function editGroup(group: BrandGroup, field?: string,duplicate?:ScopeCopy) {
  const section = sections.value.find(section => section.groups.some(row => row.id === group.id));
  if (!section) return;
  const next = section.groups.map(row => row.id === group.id ? group : row).filter(row => row.items.length);
  if (next.length) editSection({ ...section, groups: next }, field && group.id + '/' + field,duplicate);
  else commit(sections.value.filter(row => row.id !== section.id));
}
function edit(item: BrandItem, field?: string) {
  const group = currentGroup.value;
  if (group) editGroup({ ...group, items: group.items.map(row => row.id === item.id ? item : row) }, field && item.id + '/' + field);
}
function append(group: BrandGroup, item: BrandItem,from?:string) {
  editGroup({ ...group, items: [...group.items, item] },undefined,from?{from,to:item.id}:undefined);
  select(item.id, true);
}
const notice = ref('');
let noticeTimer: ReturnType<typeof setTimeout>;
function notify(message: string) {
  clearTimeout(noticeTimer);
  notice.value = message;
  noticeTimer = setTimeout(() => { notice.value = ''; }, 2800);
}
const selectedNode = computed(() => current.value && componentAt(current.value, selection.value.path ?? []));
provide(activeComponent, selectedNode);
provide(activeVariant, computed(() => current.value && slotScope(current.value.axes, selection.value.variant)));
const selectedPart = computed(() => {
  const id = current.value?.definitionId;
  const part = selection.value.compositionPart;
  if (id && part) return layer.value.definitions[id]?.parts.find(row => row.id === part);
});
const editTarget = computed(() => {
  if (selection.value.group) return;
  if (!current.value?.definitionId) return selectedNode.value?.component;
  return catalogEntries.find(entry => entry.id === selectedPart.value?.component)?.id;
});
function openComponent(id: CatalogId) {
  const item = current.value;
  if (!item || editTarget.value !== id) return;
  const props = { ...scene.value.defaults?.[id] };
  if (item.definitionId && selectedPart.value) {
    const traces = scene.value.instances?.[item.id]?.traces;
    for (const key of Object.keys(context.value.catalog[id].axes)) {
      const trace = traces?.[address(selectedPart.value.id, key)];
      if (trace) props[key] = trace.value;
    }
  } else {
    const selected = selectedClip(item, selection.value);
    for (const [key, values] of Object.entries(liveItem(selected.item).axes)) {
      if (values.length === 1) props[key] = values[0];
    }
  }
  visit(kitContext(id), props);
}
// Inspector edits and history can remove a child or change the variant order.
// Never let the next clipboard command act on an invisible, outdated path.
watch(current, (item, previous) => {
  if (!item || previous?.id !== item.id) return;
  const { path, variant, compositionPart } = selection.value;
  if (compositionPart && item.definitionId && !selectedPart.value) {
    selection.value = {};
    return;
  }
  if (variant !== undefined && JSON.stringify(previous.axes) !== JSON.stringify(item.axes) &&
    (variant !== 0 || variantCount(liveItem(previous).axes) > 1 || variantCount(liveItem(item).axes) > 1)) {
    selection.value = {};
  } else if (path?.length && !selectedNode.value) {
    const parent = path.slice(0, -1);
    while (parent.length && !componentAt(item, parent)) parent.pop();
    selection.value = { variant, path: parent };
  }
});
const selectionLabel = computed(() => {
  const item = current.value;
  if (!item) return '';
  const { compositionPart, variant, path } = selection.value;
  if (item.definitionId && compositionPart) {
    return selectedPart.value?.name ?? '';
  }
  const name = path?.length && selectedNode.value ? entries.get(selectedNode.value.component)!.label : '';
  const caption = variant === undefined ? '' : variantAt(liveItem(item).axes, variant).caption;
  return [name, caption].filter(Boolean).join(' · ');
});
const pasteDestination = computed(() => {
  const item = current.value;
  const node = selectedNode.value;
  if (!target.value && item && !selection.value.group) {
    if (item.definitionId) return { kind: 'composition', id: item.definitionId, label: layer.value.definitions[item.definitionId].name } as const;
    if (node?.component === 'card') {
      const part = selection.value.part ?? 'content';
      return { kind: 'card', part, label: partLabel(part) } as const;
    }
    if (node && (selection.value.variant !== undefined || selection.value.path?.length ||
      slotsByComponent.get(node.component)?.some(slot => !slot.managed))) {
      return { kind: 'slot', label: entries.get(node.component)!.label } as const;
    }
  }
  const group = target.value ?? currentGroup.value;
  return { kind: 'group', group, label: group ? groupTitle(group) : 'a new section' } as const;
});
const choices = shallowRef<{ key: string; label: string; count?: number }[]>([]);
watch([current, selection, editable], () => { choices.value = []; });
function paste(clip: ComponentClip, key?: string) {
  const to = pasteDestination.value;
  const path = selection.value.path ?? [];
  if (clip.item.definitionId && !layer.value.definitions[clip.item.definitionId]) throw Error('This composition is no longer available.');
  if (to.kind === 'composition') {
    const contract = inspector.value?.contract;
    let slot = contract?.pasteSlot;
    const owned = layer.value.definitions[to.id].slots.filter(s => s.owner === selection.value.compositionPart);
    if (!slot && owned.length) {
      const available = owned.filter(s => (s.content?.length ?? 0) < s.max &&
        s.accept.some(rule => rule.component === (clip.item.definitionId ?? clip.item.component)));
      if (!available.length) throw Error('Select a compatible slot in the composition tree.');
      if (available.length > 1 && !key) {
        choices.value = available.map(s => ({ key: s.id, label: s.name ?? s.outlet, count: s.content?.length }));
        return;
      }
      slot = { id: key ?? available[0].id, target: 'content' };
    }
    const result = pasteIntoComposition(product.value, context.value, to.id, clip, slot);
    saveProduct(result.product);
    selection.value = { compositionPart: result.id };
    nextTick(() => contract?.jump(result.id, false));
  } else if (to.kind === 'card') {
    const item = current.value!;
    const child = { ...pasteSlot(clip), id: crypto.randomUUID() };
    const next = appendCardChild(item, path, to.part, child);
    if (next === item) throw Error('Select a card part to paste into.');
    editSelection(next, [...path, { child: child.id }]);
  } else if (to.kind === 'slot') {
    const available = pasteOptions(selectedNode.value!, clip);
    if (!available.length) throw Error('No compatible slot. Select another component or a group in Layers.');
    if (available.length > 1 && !key) {
      const node = selectedNode.value!;
      choices.value = available.map(({ key, label }) => ({
        key, label, count: isInitialControl(node, key) ? 0 : slotList(node.slots?.[key]).length,
      }));
      return;
    }
    const slot = key ?? available[0].key;
    const next = pasteInSlot(current.value!, path, slot, clip);
    const child = slotList(componentAt(next, path)?.slots?.[slot]).at(-1)!;
    editSelection(next, [...path, slotStep(slot, child.id)]);
  } else {
    const item = pasteItem(clip);
    if (to.group) append(to.group, item,clip.item.id);
    else {
      const section = newSection(item, nextCell(sections.value));
      if (item.definitionId) {
        section.title = item.name;
        section.description = 'ProductDS';
      }
      commit([...sections.value, section],undefined,{from:clip.item.id,to:item.id});
      select(item.id, true);
    }
    library.value?.revealLayer();
  }
  notify('Pasted ' + itemName(clip.item) + ' into ' + to.label);
}
function selectPath(path: CardPath) {
  selection.value = { variant: selection.value.variant, path };
  nextTick(() => inspector.value?.showSlots(path));
}

function checkNamed(item: BrandItem) {
  if (definitions.value.some(d => d.slots.some(s => s.accept.some(rule => rule.named?.includes(item.id))))) {
    throw Error('A slot uses this named variant. Copy it or unlink the variant first.');
  }
}
function editSelection(next: BrandItem, path: CardPath, change?: ComponentChange) {
  const currentItem = current.value!;
  const { variant } = selection.value;
  // A nested size already has a per-variant override. For other changes,
  // isolate the sample before altering its axes so the index still resolves.
  const scopedSize = path.length && change?.kind === 'axis' && change.key === 'size';
  if (!scopedSize && variant !== undefined && variantCount(liveItem(currentItem).axes) > 1) {
    checkNamed(currentItem);
    const group = currentGroup.value!;
    const split = replaceVariant(currentItem, variant, next);
    const updated = change ? changeComponent(split.item, { path, variant: 0 }, change) : split.item;
    if (change && updated === split.item) return;
    const rows = split.rows.map(row => row === split.item ? updated : row);
    editGroup({ ...group, items: group.items.flatMap(row => row.id === currentItem.id ? rows : [row]) });
    select(split.item.id, true, { variant: 0 });
  } else {
    const updated = change ? changeComponent(next, selection.value, change) : next;
    if (updated === currentItem) return;
    edit(updated);
  }
  selectPath(path);
}

const addPart = ref<CardPart>();
watch([current, selection, editable], () => { addPart.value = undefined; });
function addToCard(components: CatalogId[]) {
  const item = current.value;
  const part = addPart.value;
  if (!item || !part) return;
  addPart.value = undefined;
  const path = selection.value.path ?? [];
  const children = components.map(id => newCardChild(id, part));
  const next = children.reduce((row, child) => appendCardChild(row, path, part, child), item);
  if (next === item) return;
  try { editSelection(next, [...path, { child: children.at(-1)!.id }]); }
  catch (error) { notify(error instanceof Error ? error.message : 'Could not add to this card.'); }
}

function takeSelection(cut: boolean) {
  const item = current.value!;
  const { variant, path, compositionPart } = selection.value;
  if (item.definitionId && compositionPart) {
    const result = compositionClip(product.value, context.value, item.definitionId, compositionPart, cut);
    if (result.product) {
      saveProduct(result.product);
      selection.value = {};
      nextTick(() => inspector.value?.contract?.jump(layer.value.definitions[item.definitionId!].parts[0].id, false));
    }
    return result.clip;
  }
  const source = selectedClip(item, selection.value);
  if (!cut) return source;
  if (path?.length) {
    const parent = path.slice(0, -1);
    const step = path.at(-1)!;
    if ('slot' in step && isInitialControl(componentAt(item, parent)!, step.slot)) {
      throw Error('Field needs a control. Copy this input or replace it in the Default slot.');
    }
    const next = removeChild(item, path);
    if (next === item) throw Error('Select a component on the canvas.');
    editSelection(next, parent);
  } else {
    checkNamed(item);
    const group = currentGroup.value!;
    const rest = variant === undefined ? [] : withoutVariant(item, variant);
    editGroup({ ...group, items: group.items.flatMap(row => row.id === item.id ? rest : [row]) });
    select('');
  }
  return source;
}
function clipboard(command: ClipboardCommand | 'delete' | 'duplicate', key?: string) {
  if (!active.value || !editable.value) return;
  try {
    if (command === 'paste') {
      choices.value = [];
      if (clip.value) paste(clip.value, key);
      return;
    }
    if (!current.value) return;
    const source = takeSelection(command === 'cut' || command === 'delete');
    if (command === 'delete') return;
    if (command === 'duplicate') {
      const item = pasteItem(source);
      append(currentGroup.value!, { ...item, name: itemName(item) + ' copy' },source.item.id);
      return;
    }
    clip.value = source;
    notify((command === 'cut' ? 'Cut ' : 'Copied ') + itemName(source.item));
  } catch (error) {
    notify(error instanceof Error ? error.message : 'Could not edit this component.');
  }
}
async function addGroup(section: BrandSection, component: CatalogId) {
  const item = newComponent(component);
  const title = component === section.groups[0].items[0].component ? 'Group ' + (section.groups.length + 1) : item.name;
  editSection({ ...section, groups: [...section.groups, newGroup(item, title)] });
  select(item.id, true);
  await nextTick();
  inspector.value?.editTitle();
}
function insert(component: CatalogId, drop?: Extract<CanvasAction, { kind: 'drop' }>) {
  const section = sections.value.find(row => row.id === drop?.section);
  const matches = (row: BrandGroup) => row.items.some(item => item.component === component);
  const group = drop ? section?.groups.find(row => row.id === drop.group) : target.value
    ?? (currentGroup.value && matches(currentGroup.value) ? currentGroup.value : groups.value.find(matches));
  if (section && !group) return addGroup(section, component);
  const item = newComponent(component);
  if (group) return append(group, item);
  const cell = nextCell(sections.value, drop?.cell);
  commit([...sections.value, newSection(item, cell)]);
  select(item.id, !drop || drop.cell.row !== cell.row);
}
watch([mode, interactive, showKit], () => { destination.value = ''; });
watch(panel, value => { if (compact.value && value !== 'kit') destination.value = ''; });

async function action(event: CanvasAction) {
  if (!active.value || kitId.value) return;
  if (event.kind === 'openKit' || event.kind === 'insertKit') {
    if (mode.value !== 'kit' || !entries.has(event.component)) return;
    if (event.kind === 'openKit') return visit(kitContext(event.component));
    visit('canvas');
    return insert(event.component);
  }
  if (event.kind === 'edit' || event.kind === 'locate') {
    const owner = sheets.value.find(row => row.sections.some(section => sectionItems(section).some(item => item.id === event.id)));
    if (!owner) return;
    if (owner.id !== sheet.value.id) openSheet(owner.id);
    const needsNote = !items.value.find(item => item.id === event.id)?.annotation.trim();
    visit('canvas');
    select(event.id, true);
    await nextTick();
    if (event.kind === 'edit' && needsNote) inspector.value?.annotate();
    return;
  }
  if (mode.value === 'canvas' && !interactive.value && (event.kind === 'output' || event.kind === 'inputPresence')) return;
  if (event.kind === 'previewProp') {
    if (mode.value !== 'canvas') return;
    const definition = items.value.find(item => item.id === event.id)?.definitionId;
    if (!definition) return;
    if (!event.key) { delete propPins.value[event.id]; return; }
    const facet = get(apis.value[definition]?.facets, event.key);
    if (!facet || facet.private || facet.compute) return;
    if (!interactive.value) {
      if (event.value !== undefined && !accepts(facet, event.value)) return;
      const call = trials.value[event.id] ??= {};
      const bag = facet.state ? 'state' : 'props';
      if (event.value === undefined) delete call[bag]?.[event.key];
      else (call[bag] ??= {})[event.key] = event.value;
      if (selected.value !== event.id) select(event.id);
      return;
    }
    if (event.value === undefined) delete propPins.value[event.id]?.[event.key];
    else if (accepts(facet, event.value)) (propPins.value[event.id] ??= {})[event.key] = event.value;
    return;
  }
  if (event.kind === 'selfState') {
    if (mode.value !== 'canvas' || !interactive.value) return;
    const scopes = interactions.value[event.id] ??= {};
    const values = scopes[event.scope] ??= {};
    if (event.value === undefined) delete values[event.key];
    else values[event.key] = event.value;
    return;
  }
  if (event.kind === 'output') { outputs.value[event.id] = event.name; return; }
  if (event.kind === 'inputPresence') {
    const [root, ...parts] = event.scope.split('/');
    let d = layer.value.definitions[root];
    let call = trials.value[event.id] ??= {};
    for (const key of parts) {
      const part = d?.parts.find(p => p.id === key);
      if (!part) return;
      d = layer.value.definitions[part.component];
      call = (call.children ??= {})[key] ??= {};
    }
    if (d?.host?.hasValue) (call.state ??= {})[d.host.hasValue] = event.filled;
    return;
  }
  if (event.kind === 'stop') interactive.value = false;
  if (!editable.value) return;
  switch (event.kind) {
    case 'clipboard': clipboard(event.command); break;
    case 'select':
      select(event.id, false, event.selection);
      if (event.editText && editor.value?.text) textRequest.value++;
      if (event.inspect) {
        if (compact.value && editor.value) panel.value = '';
        await nextTick();
        if (event.selection?.compositionPart) inspector.value?.contract?.jump(event.selection.compositionPart, false);
        else inspector.value?.showSlots(event.selection?.path);
      } else if (compact.value) panel.value = '';
      break;
    case 'changeComponent':
      if (current.value && editor.value && editor.value.target === event.target) {
        try { editSelection(current.value, selection.value.path ?? [], event.change); }
        catch (error) { notify(error instanceof Error ? error.message : 'Could not edit this component.'); }
      }
      break;
    case 'addToCard':
      if (editor.value?.component === 'card' && event.target === editor.value.target && cardParts.includes(event.part)) {
        addPart.value = event.part;
      }
      break;
    case 'dropInCard': {
      const item = items.value.find(item => item.id === event.id);
      if (!item) break;
      const child = newCardChild(event.component, event.part);
      const next = appendCardChild(item, event.path, event.part, child);
      if (next === item) break;
      select(item.id);
      edit(next);
      await nextTick();
      selectPath([...event.path, { child: child.id }]);
      break;
    }
    case 'drop': await insert(event.component, event); break;
    case 'addGroup': {
      const section = sections.value.find(row => row.id === event.id);
      if (section) await addGroup(section, section.groups[0].items[0].component);
      break;
    }
    case 'section':
      if (!sections.value.some(section => section.id === event.id)) break;
      select(event.id);
      await nextTick();
      sectionInspector.value?.editTitle();
      break;
    case 'group': {
      const group = groups.value.find(row => row.id === event.id);
      if (group) {
        select(group.items[0].id, false, { group: true });
        await nextTick();
        inspector.value?.editTitle();
      }
      break;
    }
    case 'resizeSection': {
      const section = selectedSection.value;
      if (!section || section.id !== event.id || !validSectionSize(event)) break;
      if (section.width !== event.width || section.height !== event.height) {
        editSection({ ...section, width: event.width, height: event.height });
      }
      break;
    }
    case 'move': {
      const next = moveSection(sections.value, event.id, event.cell);
      if (next !== sections.value) commit(next);
      break;
    }
    case 'tidy': {
      const columns = Math.ceil(Math.sqrt(sections.value.length));
      commit(orderedSections(sections.value).map((section, index) => ({
        ...section, column: index % columns, row: Math.floor(index / columns),
      })));
      break;
    }
    case 'undo': store.undo(); break;
    case 'redo': store.redo(); break;
    case 'duplicate': clipboard('duplicate'); break;
    case 'remove': clipboard('delete'); break;
    case 'append':
    case 'insert':
      showKit.value = true;
      panel.value = 'kit';
      await nextTick();
      destination.value = event.kind === 'append' ? event.id : '';
      library.value?.showKit();
      break;
  }
}
function shortcuts(event: KeyboardEvent) {
  if (event.defaultPrevented || !active.value) return;
  const inView = view.value?.contains(event.target as Node);
  // Cutting a layer or committing a sheet name can remove the focused element.
  if (!inView && event.target !== document.body) return;
  if (choices.value.length || mapping.value) return;
  if (event.key === 'Escape') {
    if (editable.value && !destination.value && !compact.value && (event.target as Element).closest('.library .layer')) {
      const { path } = selection.value;
      if (path?.length) selectPath(path.slice(0, -1));
      else select('');
    }
    destination.value = '';
    panel.value = '';
    interactive.value = false;
    return;
  }
  if (!editable.value) return;
  const command = clipboardCommand(event);
  if (command) {
    if (command === 'paste' ? clip.value : current.value) {
      event.preventDefault();
      if (!event.repeat) clipboard(command);
    }
    return;
  }
  if (!inView || !current.value || (event.target as HTMLElement).closest('input,textarea,select,[contenteditable]')) return;
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'd') clipboard('duplicate');
  else if (event.key === 'Delete' || event.key === 'Backspace') clipboard('delete');
  else return;
  event.preventDefault();
}
const fileInput = ref<HTMLInputElement>();
const candidate = shallowRef<Brand & { surfaceMaterials?: MaterialConfig }>();
const fileError = ref('');
async function readFile(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  fileError.value = '';
  candidate.value = undefined;
  try { candidate.value = readProduct(await readTokenFile(file), dimensions.value); }
  catch (error) { fileError.value = error instanceof Error ? error.message : 'Could not load the product.'; }
}
function replaceCanvas() {
  if (!candidate.value) return;
  const { surfaceMaterials, ...brand } = candidate.value;
  store.editBrand(brand, undefined, surfaceMaterials);
  clip.value = undefined;
  trials.value = {};
  outputs.value = {};
  openSheet(candidate.value.sheets[0].id);
  candidate.value = undefined;
  reveal.value = 0;
  visit('canvas');
}
function download(format: 'json' | 'md' | 'ts') {
  let body: string;
  try {
    fileError.value = '';
    const p = product.value;
    const materials = materialConfig.value ?? {};
    if (format !== 'ts' && p.responsive && !rules.value) throw Error('Select.overlay requires an Alma Foundation profile');
    const delivery = format !== 'ts' && rules.value && (p.responsive || ['label-md', 'body-sm'].every(id => rules.value?.tokens[id + '/font-size']))
      ? productDelivery(rules.value, environment.value, store.config) : undefined;
    const extra = format !== 'ts' && (p.responsive || materialConfig.value || definitions.value.length || Object.keys(layer.value.defaults).length) ?
      { product: pack(p), theme: themePatch(p, context.value), agent: agent(p, context.value),
        surfaceMaterials: materialDocument(materials) } : undefined;
    body = format === 'ts' ? mappingTypescript(p, context.value) : format === 'json'
      ? JSON.stringify({ format: 'alma.product', version: 3, ...brandExtensions.value, name: title.value, sheets: sheets.value, ...extra, delivery }, null, 2)
      : brandMarkdown(title.value, sheets.value) + (delivery ? '\n' + delivery.result.instructions + '\n' : '') + (extra ? '\n' + extra.agent.markdown + '\n' + materialMarkdown(materials) : '');
  } catch (e) { fileError.value = String(e); return; }
  const url = URL.createObjectURL(new Blob([body], { type: format === 'json' ? 'application/json' : format === 'ts' ? 'text/plain;charset=utf-8' : 'text/markdown;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = format === 'ts' ? 'facet-mappings.ts' : format === 'json' ? 'product-ds.json' : 'brand-guidelines.md';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

const query = ref('');
const group = ref('all');
const density = ref(store.config.axes!.selection.density);
const platformOverride = ref<PlatformModeId>();
const platform = computed({
  get: () => store.activeTarget?.context.axis ?? platformOverride.value ?? store.config.axes!.selection.platform,
  set(value: string) {
    if (Object.hasOwn(store.config.axes!.platform, value)) platformOverride.value = value as PlatformModeId;
  },
});
const platformOptions = computed(() => Object.keys(store.config.axes!.platform).map(value => ({
  value, label: value === 'hmi' ? 'HMI' : value[0].toUpperCase() + value.slice(1),
})));
const zoom = ref('1');
const reset = ref(0);
const groupOptions = [{ value: 'all', label: 'All examples' },
  { value: 'compositions', label: 'Compositions' },
  ...catalogGroups.map(({ group }) => ({ value: group, label: group }))];
const densityOptions = ['compact', 'default', 'comfortable'].map(value => ({ value, label: value[0].toUpperCase() + value.slice(1) }));
const zoomOptions = [0.5, 0.75, 1, 1.25, 1.5].map(value => ({ value: String(value), label: `${value * 100}%` }));
const url = new URL(window.location.href);
url.search = '?systemPreview=1';
url.hash = '';
const src = url.href;
const active = computed(() => store.step === 'preview');
const TokenCodeEditor = defineAsyncComponent(() => import('../workbench/TokenCodeEditor.vue'));
const codeOpen = ref(false);
const codeDirty = ref(false);
const codeEdit = shallowRef<TokenEdit>();
const showCode = computed(() => codeOpen.value && !kitId.value);
const previewTheme = usePreviewTheme(active, computed(() => showCode.value ? codeEdit.value : undefined));
const { apply, result, pending, error, retry, compositions } = previewTheme;
function closeCode() {
  codeOpen.value = false;
  view.value?.querySelector<HTMLButtonElement>('.code-toggle')?.focus();
}

function syncFrame() {
  const frame = iframe.value;
  const document = frame?.contentDocument;
  if (!active.value || kitId.value || !document || !frame?.contentWindow) return;
  if (!apply(document, density.value, platform.value, mode.value === 'kit' ? zoom.value : '1')) return;
  // Same-origin canvas. Queue its Vue update in the current microtask checkpoint
  // instead of posting a task that can run after the theme capture.
  frame.contentWindow.dispatchEvent(new CustomEvent('alma:canvas-settings', {
    detail: { surfaceMaterials: materialConfig.value ? JSON.parse(JSON.stringify(materialConfig.value)) : undefined,
      colorMode: store.previewMode, ...mode.value === 'kit'
      ? { mode: mode.value, group: group.value, query: query.value, compositions: compositions.value }
      : { mode: mode.value, group: '', query: '', compositions: [], product: JSON.parse(JSON.stringify(scene.value)) } },
  }));
}
function styleSample(document: Document) {
  return apply(document, density.value, platform.value, '1');
}

function ready(event: MessageEvent) {
  if (event.origin !== window.location.origin || event.source !== iframe.value?.contentWindow) return;
  if (event.data?.type === 'alma:canvas-ready') syncFrame();
  if (event.data?.type === 'alma:canvas-action') void action(event.data.action);
}

watch([result, active, () => store.previewAppearance, density, platform, zoom, group, query, mode, kitId, scene], syncFrame, { flush: 'post' });
let observer: ResizeObserver;
onMounted(() => {
  window.addEventListener('message', ready);
  window.addEventListener('keydown', shortcuts);
  observer = new ResizeObserver(([entry]) => { compact.value = entry.contentRect.width < 930; });
  observer.observe(view.value!);
});
onBeforeUnmount(() => {
  clearTimeout(noticeTimer);
  observer.disconnect();
  window.removeEventListener('message', ready);
  window.removeEventListener('keydown', shortcuts);
});
</script>

<template>
  <section ref="view" class="system-preview-view" :class="{ compact }">
    <div class="system-preview-toolbar">
      <div class="tabs" role="group" aria-label="Editor mode">
        <button v-for="tab in editorModes" :key="tab.id" :aria-pressed="tab.id === mode"
          @click="visit(tab.id)">{{ tab.label }}</button>
      </div>
      <div class="environment" role="group" aria-label="Editor environment">
        <EnumTokenCell :model-value="store.previewAppearance" @update:model-value="workspaceTheme.selectAppearance" :options="store.appearanceOptions" label="Editor theme" />
        <EnumTokenCell v-model="density" :options="densityOptions" label="Editor density" />
        <EnumTokenCell v-if="targets.length>1" :model-value="store.activeTarget?.id??'shared'" :options="targetChoices" label="Preview as" @update:model-value="store.previewTarget=$event==='shared'?'':$event"/>
        <EnumTokenCell v-else v-model="platform" :options="platformOptions" label="Editor platform"
          :title="`Minimum target size · ${store.config.axes!.platform[platform].minTargetSize} px`" />
      </div>
      <RuntimeColors :colors="previewTheme.colors" />
      <Button v-if="showParameters" size="sm" intent="action" treatment="transparent" @click="emit('openParameters')">Parameters</Button>
      <Button v-if="!kitId" class="code-toggle" size="sm" intent="action" :treatment="codeOpen ? 'subtle' : 'transparent'"
        :aria-expanded="codeOpen" :data-dirty="codeDirty" @click="codeOpen = !codeOpen">
        <template #leading-slot><CodeIcon /></template>Token code
      </Button>
      <template v-if="mode === 'canvas'">
        <IconButton v-if="!interactive" size="sm" label="Toggle library" title="UI kit and layers"
          @click="compact ? panel = panel === 'kit' ? '' : 'kit' : showKit = !showKit"><MenuStackedIcon /></IconButton>
        <Button v-if="compact && !interactive && currentSection" size="sm" intent="action" treatment="subtle"
          @click="panel = panel === 'inspector' ? '' : 'inspector'">Inspect</Button>
        <div class="canvas-mode" role="group" aria-label="Canvas mode">
          <button :aria-pressed="!interactive" title="Select and edit components" @click="interactive = false; panel = ''">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 1.5 14 8 8.5 9.5 6 15Z"/></svg>Edit
          </button>
          <button :aria-pressed="interactive" title="Try live components (Esc to exit)" @click="interactive = true; panel = ''">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2 14 8 4 14Z"/></svg>Interact
          </button>
        </div>
      </template>
      <template v-if="mode === 'docs'">
        <input ref="fileInput" type="file" accept=".json,application/json" aria-label="Product JSON file" hidden @change="readFile" />
        <Button size="sm" intent="action" treatment="transparent" @click="fileError = ''; candidate = starterBrand()">Load starter</Button>
        <Button size="sm" intent="action" treatment="transparent" @click="fileInput?.click()">Import JSON</Button>
        <Button size="sm" intent="action" treatment="subtle" @click="download('json')">Product JSON</Button>
        <Button v-if="definitions.length" size="sm" intent="action" treatment="subtle" @click="download('ts')">Export mappings TS</Button>
        <Button size="sm" intent="accent" @click="download('md')">Export Markdown</Button>
      </template>
    </div>
    <div v-if="mode === 'kit' && !kitId" class="editor-tools">
      <SearchInput size="sm" v-model="query" aria-label="Search editor" placeholder="Search components and compositions" />
      <EnumTokenCell v-model="group" :options="groupOptions" label="Editor group" />
      <EnumTokenCell v-model="zoom" :options="zoomOptions" label="Editor zoom" />
      <Button size="sm" intent="action" treatment="transparent" @click="reset++">Reset canvas</Button>
      <Text variant="label-sm" color="secondary">{{ catalogEntries.length }} components · {{ compositions.length }} recipes</Text>
    </div>
    <div v-if="mode === 'docs' && (fileError || candidate)" class="editor-tools">
      <span v-if="fileError" role="alert">{{ fileError }}</span>
      <template v-if="candidate">
        <span>Replace this canvas with {{ candidate.sheets.length }} sheets? {{ candidate.surfaceMaterials ? 'Surface materials will also be replaced.' : 'Project tokens stay unchanged.' }}</span>
        <Button size="sm" intent="accent" @click="replaceCanvas">Replace canvas</Button>
      </template>
      <Button size="sm" intent="action" treatment="transparent" @click="fileError = ''; candidate = undefined">Cancel</Button>
    </div>
    <details v-if="error">
      <summary>{{ result ? 'Showing last valid tokens' : 'Preview unavailable' }} · Token generation failed</summary>
      <Text as="p" variant="body-sm">{{ error }}</Text>
      <button @click="retry++">Retry</button>
    </details>
    <KeepAlive>
      <ComponentWorkbenchView v-if="kitId" :origin="origin" @source="goToSource" ref="workbench" :component-id="kitId" :theme="previewTheme"
        :api-product="product" :api-context="context" @map="openKitMap" @product="saveProduct" :composition="kitCompositions[kitId]" @edit="editKit"
        :density="density" :platform="platform" @select="visit(kitContext($event))" @overview="visit(kitOverview)" />
    </KeepAlive>
      <FacetMapDialog v-if="mapping" v-bind="mapping" :scope-data="scoped.data.value" :context="context" :src="src" :style-sample="styleSample"
        @apply="applyMap" @close="mapping = undefined" />
    <div v-show="!kitId" class="studio">
      <button v-if="editable && compact && panel" class="veil" aria-label="Close panel" @click="panel = ''" />
      <BrandLibrary :assignments="scoped.scopes.value.instances" @part="selectPart" :active-part="selection.compositionPart" :origin="origin" @source="goToSource" :definitions="definitions" @compose="compose" v-show="editable && (compact ? panel === 'kit' : showKit)" ref="library" :sections="sections" :target="target" @cancel="destination = ''"
        :selected="current?.id ?? ''" :selected-section="selectedSection?.id" :path="selection.path" @nested="selectPath($event); panel = 'inspector'; reveal++"
        @insert="insert" @select="(id, group) => select(id, true, { group })" />
      <div class="sheet-view">
        <BrandSheets v-if="mode === 'canvas'" :sheets="sheets" :active="sheet" :editable="editable" @select="openSheet" @update="saveSheets" />
        <iframe :key="reset" ref="iframe" :src="src" title="Alma component canvas" class="system-preview-frame" @load="syncFrame" />
      </div>
      <SectionInspector v-if="mode === 'canvas' && selectedSection" v-show="editable && (!compact || panel === 'inspector')"
        ref="sectionInspector" :key="selectedSection.id" :section="selectedSection" :sheets="sheets" :sheet="sheet"
        @edit="editSection" @move="moveToSheet" @close="compact ? panel = '' : select('')" />
      <BrandInspector v-else-if="mode === 'canvas' && current && currentSection && currentGroup" v-show="editable && (!compact || panel === 'inspector')" ref="inspector" :key="current.id"
         :product="product" :context="context" :call="trials[current.id] ?? {}" :output="outputs[current.id]"
        @product="saveProduct" @trial="trials[current.id] = $event" @compose="compose()" @map="openMap"
        :edit-target="editTarget" @open-component="openComponent"
        :sheets="sheets" :sheet="sheet" @move="moveToSheet" :selection-label="selectionLabel" @whole="select(current.id)"
        :item="current" :section="currentSection" :group="currentGroup" @group="editGroup" @section="editSection" @edit="edit" @duplicate="clipboard('duplicate')" @remove="clipboard('delete')" @close="compact ? panel = '' : select('')">
        <template #runtime>
          <ProductInspector v-if="pilots[current.component] && rules" :name="pilots[current.component]" :rules="rules"
            :product="product" :env="environment" @preview="trialEnvironment=$event" @product="saveProduct" />
        </template>
      </BrandInspector>

      <SlotPicker v-if="addPart" owner="card" side="default" :label="partLabel(addPart)" :part="addPart" multiple
        @insert="addToCard" @close="addPart = undefined" />
      <Dialog v-if="choices.length && editable" :open="true" :title="'Paste into ' + pasteDestination.label"
        @update:open="!$event && (choices = [])">
        <div class="paste-choices">
          <Text variant="body-sm">Choose a slot for {{ clip?.item.name }}</Text>
          <Button v-for="slot in choices" :key="slot.key" intent="action" treatment="subtle"
            @click="clipboard('paste', slot.key)">{{ slot.label }}{{ slot.count ? ' · Append after ' + slot.count : '' }}</Button>
        </div>
        <template #footer><Button size="sm" intent="action" treatment="transparent" @click="choices = []">Cancel</Button></template>
      </Dialog>
      <div v-if="editable && notice" class="pending notice" role="status">{{ notice }}</div>
      <div v-else-if="pending" class="pending" role="status">Updating tokens…</div>
    </div>
    <TokenCodeEditor v-if="codeOpen || codeDirty" v-show="showCode" :open="showCode" :failed="!!error"
      @preview="codeEdit = $event" @dirty="codeDirty = $event" @close="closeCode" />
  </section>
</template>

<style scoped lang="scss">
.system-preview-view { display: flex; flex-direction: column; height: 100%; min-height: 0; }
.system-preview-toolbar, .editor-tools {
  display: flex;
  gap: 8px;
  padding: 8px 12px;
  flex-wrap: wrap;
  align-items: center;
  border-bottom: 1px solid var(--workspace-border);
}
.editor-tools > :first-child { flex: 1 1 240px; min-width: 0; }
.editor-tools > :nth-child(2) { width: 168px; }
.editor-tools > :nth-child(3) { width: 92px; }
@container editor (max-width: 570px) {
  .editor-tools { padding: 6px; gap: 4px; }
  .editor-tools > :nth-child(2) { flex: 1; min-width: 136px; }
  .editor-tools > :nth-child(3) { width: 84px; }
}
.paste-choices { display: grid; gap: 8px; }
.canvas-mode {
  display: flex;
  gap: 4px;
  button {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
  svg { width: 14px; height: 14px; stroke: currentColor; stroke-width: 1.4; stroke-linejoin: round; fill: none; }
  [aria-pressed=true] svg { fill: currentColor; }
}
.tabs, .environment { display: flex; align-items: center; gap: 4px; }
.tabs { margin-right: auto; flex-wrap: wrap; }
.tabs button, .canvas-mode button {
  border: 0;
  border-radius: var(--shell-radius);
  height: var(--shell-height);
  font: var(--shell-font);
  padding: 0 8px;
  background: transparent;
  color: var(--workspace-muted);
  &:hover { background: var(--workspace-hover); }
  &[aria-pressed=true] { background: var(--shell-fill); color: var(--workspace-text); font-weight: 600; }
}
.environment { flex-wrap: wrap; min-width: 0; }
.environment > * { width: 124px; max-width: 100%; }
.environment > :first-child { width: 148px; }
.environment > :last-child { width: 112px; }
.code-toggle[data-dirty=true]::after { content: ''; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.studio { position: relative; display: flex; min-height: 0; flex: 1; }
.studio:has(~ .token-code.expanded) { display: none; }
.library { width: 202px; }
.inspector { width: 258px; }
.inspector:has(.contract-editor) { width: 342px; }
.sheet-view { flex: 1; display: flex; flex-direction: column; min-width: 0; }
.system-preview-frame { width: 100%; min-height: 0; display: block; flex: 1; min-width: 0; border: 0; }
.pending { position: absolute; left: 50%; top: 48px; transform: translateX(-50%); padding: 4px 10px; border-radius: 6px; background: var(--workspace-bg); font-size: 12px; pointer-events: none; }
.notice { border: 1px solid var(--workspace-border); padding: 8px 12px; max-width: min(400px, 85%); overflow-wrap: anywhere; z-index: 5; }
.compact {
  .system-preview-toolbar { padding: 6px; gap: 4px; }
  .environment { order: 1; flex: 1 1 404px; }
  .environment > * { flex: 1 1 90px; min-width: 0; }
  .library, .inspector { position: absolute; inset-block: 0; z-index: 2; max-width: 90%; }
  .inspector { right: 0; }
  .library { left: 0; }
  .veil { position: absolute; inset: 0; z-index: 1; border: 0; background: color-mix(in srgb, var(--workspace-text) 12%, transparent); }
}
</style>
