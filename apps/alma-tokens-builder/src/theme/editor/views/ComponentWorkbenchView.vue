<template>
<div class="components-workbench" :class="{'workbench-with-inspector': editorSection !== 'api'}">
 <nav class="workbench-catalog editor-inspector" aria-label="Component catalog">
  <Button size="sm" intent="action" treatment="transparent" @click="emit('overview')">
   <template #leading-slot><span aria-hidden="true">←</span></template>All components
  </Button>
  <SegmentedControl v-if="editorSection !== 'api'" class="catalog-mode" size="sm" width-strategy="fill"
   v-model="catalogMode" label="Component navigation" :items="catalogModes"/>
  <ComponentLayers v-if="showLayers" :key="selected" :id="selected" :frame="previewFrame" :stage="runtimeStage"
   :selection="canvas?.selected" @select="motion ? motionEditor?.layer($event) : canvas?.selectLayer($event)" />
  <OriginFilter v-show="!showLayers" v-model="typeFilter">
   <TextInput size="sm" treatment="subtle" v-model="search" placeholder="Search components" aria-label="Search component catalog"/>
  </OriginFilter>
  <small v-show="!showLayers">{{ filteredCount }} {{ filteredCount === 1 ? 'component' : 'components' }}</small>
  <div v-show="!showLayers" ref="catalogList" class="workbench-catalog-list" @keydown="catalogKeys">
   <section v-for="{group, entries} in filteredGroups" :key="group" :aria-label="group">
    <Text as="h3" variant="label-sm" color="secondary">{{ group }}</Text>
    <OriginRow kit :label="item.label" :origin="item.origin" @source="revealSource"
     v-for="item in entries" :key="item.id" size="sm" intent="action"
     :treatment="item.id === selected ? 'subtle' : 'transparent'"
     :data-catalog-id="item.id" :draggable="editing" @dragstart="dragComponent($event, item.id)" :aria-current="selected === item.id ? 'page' : undefined"
     :tabindex="item.id === catalogTabStop ? 0 : -1"
     @click="emit('select', item.id)"
    />
   </section>
   <p v-if="!filteredCount">No components found</p>
  </div>
 </nav>
 <div class="workbench-main">
  <div class="workbench-heading">
   <h2 ref="heading" tabindex="-1" :aria-label="'UI Kit / ' + entry.label">UI Kit</h2>
   <span aria-hidden="true">/</span>
   <Select :model-value="selected" :items="componentOptions" label="UI Kit component" searchable virtualized
    search-placeholder="Find a component" @update:model-value="chooseComponent"/>
  </div>
  <DocumentationTabs :motion="selected==='button'" v-model="editorSection" :documentation="documentation" label="Component editor sections">
  <template #api-actions>
   <div v-if="supported" class="workbench-toolbar">
    <Button size="sm" intent="accent" @click="emit('map', selected)">Facet map</Button>
    <Button size="sm" treatment="subtle" @click="downloadApi('json')">Export API JSON</Button>
    <Button size="sm" treatment="subtle" @click="downloadApi('ts')">Export Vue TS</Button>
    <Button size="sm" treatment="subtle" @click="apiInput?.click()">Import API JSON</Button>
    <input ref="apiInput" type="file" accept=".json" hidden @change="uploadApi($event.target as HTMLInputElement)" />
    <small v-if="apiError" role="alert">{{ apiError }}</small>
   </div>
  </template>
  <template #default>
  <Text v-if="!tokenSpecimen" variant="label-sm" color="secondary">{{ themeError || (pending ? 'Updating tokens…' : 'Project theme') }}</Text>
  <div class="workbench-toolbar">
   <Field v-if="tokenSpecimen && themeOptions.length > 1" label="Theme"><EnumTokenCell v-model="preferences.product" :options="themeOptions" label="Specimen theme"/></Field>
   <Field class="workbench-zoom-field" label="Zoom"><EnumTokenCell :model-value="String(preferences.zoom)" :options="zoomOptions" label="Specimen zoom" @update:model-value="preferences.zoom=Number($event)"/></Field>
   <Field class="workbench-background-field" label="Background">
    <EnumTokenCell v-model="preferences.background" :options="backgroundOptions" label="Specimen background"/>
   </Field>
   <Button v-if="!motion && supported && !editing" size="sm" treatment="subtle" :aria-pressed="interacting" @click="interacting = !interacting">{{ interacting ? 'Back to Setup' : 'Interact' }}</Button>
   <Button v-if="!motion && hasSlots && !interacting" size="sm" intent="action" treatment="subtle" :aria-pressed="editing" @click="toggleCanvas">{{ editing ? 'Done' : 'Edit canvas' }}</Button>
   <Button size="sm" intent="action" treatment="transparent" @click="reset">Reset specimen</Button>
   <Button v-if="tokenSpecimen" size="sm" intent="action" treatment="transparent" :aria-expanded="inspectorOpen" @click="inspectorOpen=true">Inspector</Button>
  </div>
  <p v-if="setup.error" role="alert">{{ setup.error }}</p>
  <MotionEditor v-if="motion" ref="motionEditor" :product="authored" :context="apiContext" :id="contractId" :item="item"
    :variant="variant" :content="content" :zoom="preferences.zoom" :bg="backgroundStyle" :plane="preferences.background"
    :density="density" :platform="platform" :sheet="(themeResult?.css??'')+(useCompiled?stageSheet?.css??'':'')" :edit-state="editState" @save="emit('product',$event)" @stage="runtimeStage=$event"/>
  <div v-else-if="interacting" ref="runtimeStage"  class="workbench-stage" :data-theme="store.previewAppearance" :data-background="preferences.background" :style="backgroundStyle">
   <div v-layer-source class="workbench-stage__zoom" :data-theme="store.previewAppearance" :data-density="density" :style="{ zoom: preferences.zoom }">
    <CompositionPreview :key="selected" :tree="liveTree" :definitions="mergeLayer(liveProduct).definitions" :item-id="contractId" interactive sample @interaction="interact" />
   </div>
  </div>
  <ComponentCanvas v-else ref="canvas" :key="selected" :item="item" :path="path" :editing="editing" :zoom="preferences.zoom"
    :frame="previewFrame" :content="content" @edit="edit" @inspect="inspect" @done="toggleCanvas"
    @hide="writeContent($event, false)" @label="writeContent('label', $event)" @glyph="writeContent">
  <div v-if="tokenSpecimen" ref="runtimeStage" class="workbench-stage" :data-theme="store.previewAppearance" :data-background="preferences.background" :style="[resolved?.styles.stage, backgroundStyle]">
   <div v-layer-source class="workbench-stage__zoom" :data-theme="store.previewAppearance" :data-density="density" :data-platform="platform" :style="{zoom:preferences.zoom,width:(100/preferences.zoom)+'%'}">
    <MaterialStage :enabled="showMaterial" :config="materials" :mode="store.previewMode">
    <ComponentSpecimen :item="item" :compiled="useCompiled" :id="tokenSpecimen" :variant="variant" :content="content" :natural="!editing && (!variant.State || variant.State === 'default')" :context="context" @variant="change" @resolved="resolved=$event"/>
    </MaterialStage>
   </div>
  </div>
  <iframe
   v-else-if="themeResult"
   :key="`${selected}:${previewReset}`"
   ref="previewFrame"
   class="workbench-demo-frame"
   :src="previewUrl"
   :title="`${entry.label} preview`"
   :style="{ height: entry.group === 'Templates' && previewHeight ? `${previewHeight}px` : undefined }"
   @load="loadPreview"
  />
  </ComponentCanvas>
  <details v-if="!motion && materialOwner && !interacting" class="material-settings">
   <summary>Material · {{ materialOwner }} · {{ materialId ?? 'Inherit' }}</summary>
   <MaterialEditor :key="materialOwner" :owner="materialOwner" />
  </details>
  <RecipeOverrides v-if="!motion && visualRecipe && !interacting" :recipe="visualRecipe" class="material-settings"/>
  <p v-if="adjustment"  class="workbench-adjustment" role="status">{{adjustment}}</p>
  </template>
  </DocumentationTabs>
 </div>
 <aside v-if="motion" id="motion-inspector" class="workbench-inspector editor-inspector" aria-label="Motion inspector"/>
 <aside v-else-if="editorSection === 'setup'" class="workbench-inspector editor-inspector" aria-label="Component inspector">
  <section v-if="interacting" class="workbench-fields" aria-label="Public properties">
   <strong>Properties · Interact</strong>
   <template v-for="(field, key) in publicFields" :key="key">
    <BooleanTokenCell v-if="booleanDomain(field)" :label="field.label || field.name"
      :model-value="!!liveTree.values[key]" @update:model-value="tryProp(key, $event)" />
    <Field v-else :label="field.label || field.name">
     <PreviewValue :label="field.name" :facet="field" :value="liveCall.props?.[key]" :current="liveTree.values[key]" @change="tryProp(key, $event)" />
    </Field>
   </template>
  </section>
  <template v-else>
  <Tabs v-model="inspector" :items="inspectorTabs" label="Editor sections" list-only/>
  <section v-if="inspector === 'properties'" class="workbench-fields">
   <template v-if="tokenSpecimen">
    <TargetScope v-if="specimenStates.length" :contract="specimenContract" :owner="selected"/>
    <small v-if="stateWarning">{{stateWarning}}</small>
    <Field v-if="specimenStates.length" label="Preview State">
     <EnumTokenCell :model-value="variant.State" :options="specimenStates" label="Specimen state" @update:model-value="change('State', $event)"/>
    </Field>
    <Button v-if="selected==='button'" size="sm" treatment="subtle" @click="editState=true;editorSection='motion'">Edit motion</Button>
    <section v-if="resolved?.recipeColor && resolved.recipeGeometry && resolved.focus && variant.State !== 'default'"
      class="focus-settings" aria-label="Focus ring">
     <strong>Focus ring</strong>
     <RecipeColor :matrix="resolved.recipeColor" focus-only/>
     <RecipeGeometry :matrix="resolved.recipeGeometry" :density="density" focus-only/>
    </section>
    <Field v-for="axis in propertyAxes" :key="axis.id" :label="axis.id">
     <EnumTokenCell :model-value="variant[axis.id]" :options="axis.values.map(value=>({value,label:value}))" :label="`${spec.name} ${axis.id}`" @update:model-value="change(axis.id,$event)"/>
    </Field>
    <BooleanTokenCell v-if="selected==='tooltip'" v-model="content.open" label="Open tooltip"/>
   </template>
   <template v-else>
    <Field v-if="stateOptions.length > 1" label="State">
     <EnumTokenCell v-model="state" :options="stateOptions" label="Specimen state"/>
    </Field>
    <Field v-for="field in fields" :key="field.key" :label="field.label">
     <EnumTokenCell :model-value="field.value" :options="field.options" :label="entry.label + ' ' + field.label"
       @update:model-value="setField(field, $event)" />
    </Field>
   </template>
   <SizingFields v-model="sizing" :axes="sizingControls" :icon-tokens="iconTokens" />
  </section>
  <section v-else class="workbench-fields">
   <div v-if="hasSlots" ref="slotPanel">
    <ComponentSlots :key="selected" :item="item" @edit="edit" />
   </div>
   <template v-if="!tokenSpecimen">
   <SegmentEditor v-if="selected === 'segmentedControl'" v-model="segments" />
   <LogoPicker v-else-if="selected === 'almaBrand'" :logo="logo" @choose="logo = $event" />
   <ImageEditor v-else-if="selected === 'image'" :image="image" @edit="image = $event" />
   <small v-else-if="!hasSlots">{{ entry.label }} has no editable content.</small>
   </template>
   <template v-else>
  <Field v-if="selected==='button'" label="Label"><TextInput size="sm" treatment="subtle" :model-value="content.label" @update:model-value="writeContent('label', $event)" aria-label="Button label"/></Field>
  <template v-if="['input','textInput','passwordInput'].includes(selected)"><Field label="Value"><TextInput size="sm" treatment="subtle" v-model="content.value" :type="selected==='passwordInput'?'password':'text'" aria-label="Specimen input value"/></Field><Field label="Placeholder"><TextInput size="sm" treatment="subtle" :model-value="content.placeholder" @update:model-value="writeContent('placeholder', $event)" aria-label="Specimen placeholder"/></Field></template>
  <template v-if="['button','input'].includes(selected)"><BooleanTokenCell :model-value="content.leading" @update:model-value="writeContent('leading', $event)" label="Leading slot"/><BooleanTokenCell :model-value="content.trailing" @update:model-value="writeContent('trailing', $event)" label="Trailing slot"/></template>
  <BooleanTokenCell v-if="selected==='button'" :model-value="content.showLabel" @update:model-value="writeContent('showLabel', $event)" label="Show label"/><BooleanTokenCell v-if="selected==='input'" :model-value="content.actions" @update:model-value="writeContent('actions', $event)" label="Show actions"/>
  <template v-if="['button','input','icon'].includes(selected)"><TextInput size="sm" treatment="subtle" v-model="glyphSearch" placeholder="Search AlmaIcons" aria-label="Search AlmaIcons glyphs"/><EnumTokenCell :model-value="content.glyph" @update:model-value="writeContent('glyph', $event)" :options="glyphOptions" label="AlmaIcons glyph"/><small>{{glyphDescription}}</small></template>
  <template v-if="selected==='card'||selected==='tooltip'"><Field label="Title"><TextInput size="sm" treatment="subtle" :model-value="content.title" @update:model-value="writeContent('title', $event)" aria-label="Specimen title"/></Field><Field label="Description"><TextInput size="sm" treatment="subtle" :model-value="content.description" @update:model-value="writeContent('description', $event)" aria-label="Specimen description"/></Field></template>
  <template v-if="selected==='card'"><BooleanTokenCell :model-value="content.header" @update:model-value="writeContent('header', $event)" label="Show header"/><BooleanTokenCell :model-value="content.showFooter" @update:model-value="writeContent('showFooter', $event)" label="Show footer"/><Field label="Content"><TextInput size="sm" treatment="subtle" :model-value="content.body" @update:model-value="writeContent('body', $event)" aria-label="Card content"/></Field><Field label="Footer"><TextInput size="sm" treatment="subtle" :model-value="content.footer" @update:model-value="writeContent('footer', $event)" aria-label="Card footer"/></Field></template>
   </template>
 </section>
  </template>
 </aside><PreviewInspector v-if="tokenSpecimen&&inspectorOpen&&resolved" :dependencies="resolved.dependencies" :errors="resolved.errors" :notes="resolved.notes" :styles="resolved.styles" :context="context" @close="inspectorOpen=false"/></div></template>
<script setup lang="ts">
import {computed,nextTick,provide,onBeforeUnmount,onMounted,reactive,ref,useTemplateRef,watch} from 'vue';
import {Text,Button,TextInput,Field,Tabs,Select,SegmentedControl} from '@alma-tokens/ds-vue';
import RecipeColor from '../components/workspace/RecipeColor.vue';
import RecipeGeometry from '../components/workspace/RecipeGeometry.vue';
import OriginRow from '../workbench/OriginRow.vue';
import OriginFilter from '../workbench/OriginFilter.vue';
import { matchesOrigin, type ComponentOrigin, type OriginTarget, type OriginFilter as Filter } from '../workbench/componentOrigin';
import SegmentEditor from '../workbench/catalog/SegmentEditor.vue';
import type { SegmentedControlItem } from '@alma-tokens/ds-vue';
import {catalogEntries,catalogGroups,defaultSegments,type CatalogId} from '../workbench/catalog/entries';
import { materialOwners, resolveMaterial } from '@alma-tokens/tokens/materials';
import MaterialStage from '../workbench/MaterialStage.vue';
import RecipeOverrides from '../components/token-editor/RecipeOverrides.vue';
import { RECIPES } from '../tokenArchitecture';
import MaterialEditor from '../components/token-editor/MaterialEditor.vue';
import ImageEditor from '../workbench/product/ImageEditor.vue';
import LogoPicker from '../workbench/product/LogoPicker.vue';
import { useCatalogSetup } from '../workbench/catalog/useCatalogSetup';
import SizingFields from '../workbench/product/SizingFields.vue';
import { sizingAxes } from '../workbench/product/axes';
import ComponentSlots from '../workbench/product/ComponentSlots.vue';
import { slotsByComponent } from '../workbench/product/slots';
import { kitEntries, kitItem, type KitPatch, type KitContent } from '../workbench/kitComposition';
import { activeComponent, activeVariant } from '../workbench/product/canvasSelection';
import { componentAt, type CardPath } from '../workbench/product/brand';
import ComponentLayers from '../workbench/ComponentLayers.vue';
import { vLayerSource } from '../workbench/componentLayers';
import ComponentCanvas from '../workbench/ComponentCanvas.vue';
import DocumentationTabs from '../documentation/DocumentationTabs.vue';
import {componentDocumentation} from '../documentation/componentDocumentation';
import {useThemeBuilderStore} from '../store';import PreviewInspector from '../components/workspace/PreviewInspector.vue';import EnumTokenCell from '../components/token-editor/EnumTokenCell.vue';import BooleanTokenCell from '../components/token-editor/BooleanTokenCell.vue';import ComponentSpecimen from '../workbench/ComponentSpecimen.vue';import {WORKBENCH_GLYPHS} from '../workbench/icons';import {COMPONENT_SPECIFICATIONS,componentSpecification,changeVariant,validateVariant,readWorkbenchPreferences,defaultContent,type ComponentId,type SpecimenContent} from '../workbench/specifications';import type {ResolvedSpecimen,SpecimenContext} from '../workbench/resolveSpecimen';
import { buttonPreview } from '../workbench/catalog/previewDefaults';
import type { usePreviewTheme } from '../workbench/previewTheme';
import {backgroundOptions, usePreviewBackground} from '../workbench/usePreviewBackground';
import type {DensityModeId,PlatformModeId} from '../themeAxes';
import { componentApi, mergeLayer, publicAxes, type Call, type Context, type Product, type Value, type Values } from '../workbench/product/contracts/model';
import { importApi, kitProduct, kitId, publicContract } from '../workbench/product/contracts/publication';
import { previewCall } from '../workbench/product/contracts/componentApi';
import { resolve } from '../workbench/product/contracts/resolve';
import { booleanDomain } from '../workbench/product/contracts/projection';
import PreviewValue from '../workbench/product/contracts/PreviewValue.vue';
import {motionSample} from '../workbench/motion/specimen';
import MotionEditor from '../workbench/motion/MotionEditor.vue';
import CompositionPreview from '../workbench/product/CompositionPreview.vue';
import { readTokenFile } from '../importSafety';
import { diagnostic, pack, unpack, validate } from '../workbench/product/contracts/document';
import { vueModule } from '../workbench/product/contracts/mappingExport';

const props = defineProps<{
  componentId: CatalogId;
  origin: (target: OriginTarget) => ComponentOrigin;
  apiProduct: Product;
  apiContext: Context;
  composition?: unknown;
  density: DensityModeId;
  platform: PlatformModeId;
  theme: ReturnType<typeof usePreviewTheme>;
}>();
const emit = defineEmits<{ source: [target: OriginTarget]; product: [product: Product]; map: [id: CatalogId]; select: [id: CatalogId]; overview: []; edit: [id: CatalogId, patch?: KitPatch, field?: string] }>();
const heading = useTemplateRef('heading');
const density = computed(() => props.density);
const platform = computed(() => props.platform);
import TargetScope from '../components/token-editor/TargetScope.vue';
const store = useThemeBuilderStore();
const preferences = reactive(readWorkbenchPreferences(store.config.axes?.selection));
const selected = computed(() => props.componentId);
const componentOptions = catalogEntries.map(({ id, label }) => ({ value: id, label }));
function chooseComponent(value: string) {
  const component = catalogEntries.find(item => item.id === value);
  if (component) emit('select', component.id);
}
const entry = computed(() => catalogEntries.find(item => item.id === selected.value)!);
const materials = computed(() => store.config.themes.surfaceMaterials);
const materialOwner = computed(() => materialOwners.find(owner => owner === entry.value.name));
const materialId = computed(() => materialOwner.value && resolveMaterial(materials.value ?? {}, materialOwner.value, store.previewMode).id);
const showMaterial = computed(() => !!materialId.value && materialId.value !== 'none');
const supported = computed(() => !!props.apiContext.catalog[selected.value]?.publish);
const contractId = computed(() => kitId(selected.value));
const authored = computed(() => kitProduct(props.apiProduct, props.apiContext, selected.value));
const contract = computed(() => supported.value ? publicContract(authored.value, props.apiContext, contractId.value) : undefined);
const documentation = computed(() => componentDocumentation(entry.value.name, entry.value.label, contract.value));
const interacting = ref(false);
const trialProps = ref<Call>({});
const apiDefinition = computed(() => componentApi(authored.value.definitions[contractId.value], props.apiContext));
const publicFields = computed(() => publicAxes(apiDefinition.value));
const liveCall = computed(() => previewCall(apiDefinition.value, trialProps.value));
const liveProduct = computed(() => selected.value==='button' && authored.value.definitions[contractId.value]?.motion?.length
 ? motionSample(authored.value,contractId.value,props.apiContext,item.value,variant.value,content.value) : authored.value);
const liveTree = computed(() => resolve(liveProduct.value, props.apiContext, contractId.value, liveCall.value));
function interact(key: string, value?: string) {
  const states = trialProps.value.state ??= {};
  if (value === undefined) delete states[key];
  else states[key] = value;
}
watch(interacting, () => { delete trialProps.value.state; });
function tryProp(key: string, value?: Value) {
  const bag = trialProps.value.props ??= {};
  if (value === undefined) delete bag[key];
  else bag[key] = value;
}
const apiInput = useTemplateRef('apiInput');
const apiError = ref('');
async function uploadApi(input: HTMLInputElement) {
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  apiError.value = '';
  try {
    const next = unpack(pack(importApi(await readTokenFile(file), props.apiProduct, props.apiContext, selected.value)));
    const issue = validate(next, props.apiContext).find(i => !i.warning);
    if (issue) throw Error(diagnostic(issue));
    emit('product', next);
  } catch (error) { apiError.value = String(error); }
}
function downloadApi(format: 'ts' | 'json') {
  apiError.value = '';
  try {
  const body = format === 'ts' ? vueModule(authored.value, props.apiContext, contractId.value) :
    JSON.stringify({ format: 'alma.component-api', version: 1, source: authored.value.definitions[contractId.value],
      overrides: authored.value.overrides[contractId.value], resolved: contract.value }, null, 2);
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([body], { type: 'text/plain' }));
  link.download = entry.value.name + '.api.' + format;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  } catch (error) { apiError.value = String(error); }
}
const editorSection=ref('setup');
const editState=ref(false);
const motionEditor=useTemplateRef('motionEditor');
const motion=computed(()=>editorSection.value==='motion'&&selected.value==='button');
watch(motion,value=>{if(value){editing.value=false;interacting.value=false}else editState.value=false});
const catalogModes = [{ value: 'library', label: 'Library' }, { value: 'layers', label: 'Layers' }];
const catalogMode = ref('library');
const showLayers = computed(() => editorSection.value !== 'api' && catalogMode.value === 'layers');
const tokenSpecimen = computed(() => entry.value.tokenSpecimen);
const { fields, setField, state, stateOptions, image, logo, exampleProps, applyExample, resetExample } = useCatalogSetup(selected,store.visibleStates);
const sizingControls = computed(() => sizingAxes(selected.value, true));
type Sizing = Pick<SpecimenContext, 'typography' | 'iconSize'>;
const sizes = reactive<Partial<Record<CatalogId, Sizing>>>({});
const iconTokens = computed(() => store.generated.foundations.filter(token => token.kind === 'sizing' && token.value > 0));
const sizing = computed({
  get: (): Sizing => {
    const current = sizes[selected.value] ?? {};
    const { iconSize } = current;
    if (typeof iconSize === 'string' && iconSize.startsWith('sizing/') && !iconTokens.value.some(t => t.name === iconSize)) {
      return { typography: current.typography };
    }
    return current;
  },
  set: (value: Sizing) => { sizes[selected.value] = value; },
});
// The standalone demo frame takes resolved pixels. Token specimens keep the path for the inspector.
const frameSizing = computed(() => {
  const { iconSize, typography } = sizing.value;
  const token = iconTokens.value.find(item => item.name === iconSize);
  return { typography, iconSize: token?.value ?? iconSize };
});
const hasSlots = computed(() => selected.value === 'card' || (selected.value !== 'icon' &&
  slotsByComponent.get(selected.value)?.some(slot => !slot.managed)));
const editing = ref(false);
const path = ref<CardPath>([]);
const canvas = useTemplateRef('canvas');
const setup = computed(() => kitItem(selected.value, props.composition, contentDefaults(tokenSpecimen.value ?? 'button')));
const item = computed(() => setup.value.item);
// A UI Kit composition is shared across sizes, independent of the Product DS selection.
provide(activeVariant, computed(() => undefined));
provide(activeComponent, computed(() => path.value.length ? componentAt(item.value, path.value) : undefined));
function edit(patch: KitPatch, field?: string) {
  emit('edit', selected.value, patch, field);
}
function writeContent<K extends keyof KitContent>(key: K, value: KitContent[K]) {
  const content = { ...kitEntries(kitEntries(props.composition).content), [key]: value };
  if (key === 'glyph') Object.assign(content, { leadingGlyph: '', trailingGlyph: '' });
  edit({ content }, key);
}
function dragComponent(event: DragEvent, id: CatalogId) {
  if (!editing.value || !event.dataTransfer) return;
  event.dataTransfer.setData('application/x-alma-component', id);
  event.dataTransfer.effectAllowed = 'copy';
}
function toggleCanvas() {
  editing.value = !editing.value;
  path.value = [];
  inspector.value = editing.value ? 'content' : 'properties';
  if (editing.value) nextTick(() => canvas.value?.focus());
}
const slotPanel = useTemplateRef('slotPanel');
async function inspect(selection: CardPath) {
  path.value = selection;
  inspector.value = 'content';
  await nextTick();
  let root: HTMLElement | null | undefined = slotPanel.value;
  for (const step of selection) {
    const selector = 'slot' in step
      ? '[data-slot-editor="' + CSS.escape(step.slot) + '"]' + (step.id ? '[data-slot-item="' + CSS.escape(step.id) + '"]' : ':not([data-slot-item])')
      : '[data-child-editor="' + CSS.escape(step.child) + '"]';
    const node: HTMLDetailsElement | null | undefined = root?.querySelector(selector);
    if (!node) break;
    node.open = true;
    root = node;
  }
  const summary = root?.querySelector('summary');
  if (selection.length && summary) {
    const rect = summary.getBoundingClientRect();
    if (rect.top < 0 || rect.bottom > innerHeight) summary.scrollIntoView({ block: 'nearest' });
  }
}
const spec = computed(() => componentSpecification(tokenSpecimen.value ?? 'button'));
const search = ref('');
const typeFilter = ref<Filter>('All');
const glyphSearch = ref('');
const inspector = ref('properties');
const inspectorOpen = ref(false);
const resolved = ref<ResolvedSpecimen>();
const adjustment = ref('');
const segments = ref<SegmentedControlItem[]>(defaultSegments());
const previewFrame = useTemplateRef('previewFrame');
function syncSlots() {
  if (tokenSpecimen.value) return;
  const slots = item.value.slots;
  previewFrame.value?.contentWindow?.postMessage({
    sizing: { ...frameSizing.value },
    variant: exampleProps.value,
    segments: selected.value === 'segmentedControl' ? segments.value.map(item => ({ ...item })) : undefined,
    materials: materials.value && JSON.parse(JSON.stringify(materials.value)), mode: store.previewMode, showMaterial: showMaterial.value,
    type: 'alma:preview-slots', id: selected.value, slots: slots && JSON.parse(JSON.stringify(slots)),
  }, window.location.origin);
}
function previewReady(event: MessageEvent) {
  if (event.source === previewFrame.value?.contentWindow && event.origin === window.location.origin
    && event.data?.type === 'alma:preview-ready') syncSlots();
}
onMounted(() => window.addEventListener('message', previewReady));
onBeforeUnmount(() => window.removeEventListener('message', previewReady));
watch([() => item.value.slots, segments, exampleProps, frameSizing, materials, () => store.previewMode], syncSlots);
const previewHeight = ref<number>();
let previewResize: ResizeObserver | undefined;
const catalogList = useTemplateRef('catalogList');
const previewReset = ref(0);
const previewUrl = computed(() => {
  const url = new URL(window.location.href);
  url.search = new URLSearchParams({ componentPreview: selected.value }).toString();
  url.hash = '';
  return url.href;
});
const filteredGroups = computed(() => {
  const query = search.value.trim().toLowerCase();
  const compact = query.replace(/\s/g, '');
  return catalogGroups.map(({ group, entries }) => ({
    group,
    entries: entries.filter(item =>
      `${item.label} ${group} ${item.aliases}`.toLowerCase().includes(query) || item.id.toLowerCase().includes(compact)
    ).map(item => ({ ...item, origin: props.origin({ kit: item.id }) }))
      .filter(item => matchesOrigin(item.origin, typeFilter.value)),
  })).filter(group => group.entries.length);
});
const visibleEntries = computed(() => filteredGroups.value.flatMap(group => group.entries));
const filteredCount = computed(() => visibleEntries.value.length);
const catalogTabStop = computed(() => visibleEntries.value.find(item => item.id === selected.value)?.id ?? visibleEntries.value[0]?.id);

const runtimeStage = ref<HTMLElement>();
watch(runtimeStage,(stage,_,cleanup)=>{
  if (!stage) return;
  props.theme.colors.attach(stage);
  cleanup(()=>props.theme.colors.detach(stage));
});
const { apply, result: themeResult, pending, error: themeError } = props.theme;
function syncPreview() {
  const doc = previewFrame.value?.contentDocument;
  if (!doc) return;
  apply(doc, density.value, platform.value, String(preferences.zoom));
  syncBackground();
}
function syncBackground() {
  const frame = previewFrame.value;
  const root = frame?.contentDocument?.documentElement;
  if (!frame || !root) return;
  // The isolated catalog cannot inherit the shell's View through the iframe.
  if (preferences.background === 'default') {
    root.style.setProperty('--workspace-view-bg', getComputedStyle(frame).getPropertyValue('--workspace-view-bg'));
  } else {
    root.style.removeProperty('--workspace-view-bg');
  }
  root.dataset.background = preferences.background;
  root.style.background = '';
  Object.assign(root.style, backgroundStyle.value);
}

function loadPreview() {
  syncPreview();
  previewResize?.disconnect();
  const body = previewFrame.value?.contentDocument?.body;
  if (!body || entry.value.group !== 'Templates') return;
  previewResize = new ResizeObserver(() => {
    previewHeight.value = Math.ceil(body.getBoundingClientRect().height) + 2;
  });
  previewResize.observe(body);
}

watch(previewFrame, () => {
  previewResize?.disconnect();
  previewHeight.value = undefined;
}, { flush: 'post' });
onBeforeUnmount(() => previewResize?.disconnect());

watch([catalogList, selected, search, typeFilter, showLayers], ([list]) => {
  if (showLayers.value) return;
  const active = list?.querySelector('[aria-current="page"]');
  if (!list || !active) return;
  const viewport = list.getBoundingClientRect();
  const button = active.getBoundingClientRect();
  if (button.top < viewport.top || button.bottom > viewport.bottom) {
    list.scrollTop += button.top - viewport.top - (viewport.height - button.height) / 2;
  }
}, { flush: 'post' });

// A cached workbench can render before its selection watcher runs on reactivation.
const contentByComponent = reactive(Object.fromEntries(
  COMPONENT_SPECIFICATIONS.map(({ id }) => [id, contentDefaults(id)]),
) as Record<ComponentId, SpecimenContent>);
function contentDefaults(id: ComponentId) {
  const content = defaultContent();
  if (id === 'icon') content.glyph = 'check';
  return { ...content, leading: id === 'button', trailing: id === 'button',
    title: id === 'tooltip' ? 'Tooltip title' : 'Card title', open: id === 'tooltip' };
}
function previewDefaults(id: ComponentId) {
  const defaults = { ...componentSpecification(id).defaults };
  if (id === 'button') defaults.Prominence = buttonPreview.prominence;
  if (id === 'icon') defaults.Size = 'md';
  return defaults;
}
watch(preferences, () => {
  try { localStorage.setItem('alma.components.v1', JSON.stringify(preferences)); }
  catch { /* Storage can be unavailable. */ }
}, {deep:true});

const variant = computed(() => preferences.variants[spec.value.id] ?? previewDefaults(spec.value.id));
const content = computed(() => contentByComponent[spec.value.id]);
watch(selected, select, { immediate: true });
watch(setup, ({ content: authored }) => {
  const id = tokenSpecimen.value;
  if (!id) return;
  const { value, open } = contentByComponent[id];
  Object.assign(contentByComponent[id], authored, { value, open });
}, { immediate: true });

// Tab enters at the current component. Up/Down wrap and Home/End select the first/last visible item.
function catalogKeys(event: KeyboardEvent) {
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
  const buttons = Array.from((event.currentTarget as HTMLElement).querySelectorAll<HTMLButtonElement>('[data-catalog-id]'));
  const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
  if (current === -1) return;
  const offset = event.key === 'ArrowDown' ? 1 : -1;
  const index = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (current + offset + buttons.length) % buttons.length;
  const target = buttons[index];
  event.preventDefault();
  target.focus();
  emit('select', target.dataset.catalogId as CatalogId);
}

function revealSource(target: OriginTarget) {
  if ('kit' in target && !visibleEntries.value.some(item => item.id === target.kit)) {
    search.value = '';
    typeFilter.value = 'All';
  }
  emit('source', target);
}

function select(id: CatalogId) {
  interacting.value = false;
  trialProps.value = {};
  editing.value = false;
  path.value = [];
  resolved.value = undefined;
  if (!visibleEntries.value.some(item => item.id === id)) {
    search.value = '';
    typeFilter.value = 'All';
  }
  editorSection.value = 'setup';
  inspector.value = 'properties';
  preferences.id = id;
  inspectorOpen.value = false;
  adjustment.value = '';
}

function applyCanvasVariant(selection: Values) {
  editorSection.value = 'setup';
  inspectorOpen.value = false;
  adjustment.value = '';
  inspector.value = 'properties';
  if (!tokenSpecimen.value) applyExample(selection);
  const { iconSize } = selection;
  const typography = selected.value === 'text' ? selection.variant : selection.typography;
  sizing.value = {
    typography: typeof typography === 'string' ? typography : undefined,
    iconSize: typeof iconSize === 'number' || typeof iconSize === 'string' ? iconSize : undefined,
  };
  const id = tokenSpecimen.value;
  if (!id) return;
  const next = previewDefaults(id);
  for (const axis of spec.value.axes) {
    const key = axis.id[0].toLowerCase() + axis.id.slice(1);
    const value = selection[key];
    if (value !== undefined && axis.values.includes(String(value))) next[axis.id] = String(value);
  }
  if (validateVariant(spec.value, next) === 'supported') preferences.variants[id] = next;
}

function change(axis: string, value: string) {
  const next = changeVariant(spec.value, variant.value, axis, value);
  preferences.variants[spec.value.id] = next.selection;
  adjustment.value = next.adjusted.length
    ? `Adjusted ${next.adjusted.map(key => `${key} → ${next.selection[key]}`).join(', ')} to a supported variant.`
    : '';
}

const sizeOrder = ['xl', 'lg', 'md', 'sm', 'xs'];
const specimenContract = computed(()=>spec.value.axes.find(axis=>axis.id==='State')?.values??[]);
const specimenStates = computed(() => store.visibleStates(selected.value,specimenContract.value).map(value => ({ value, label: value })));
const stateWarning=ref('');
watch(specimenStates,options=>{
 if(variant.value.State&&options.length&&!options.some(o=>o.value===variant.value.State)){
  stateWarning.value=variant.value.State+' is unavailable for this platform.';
  change('State',options.find(o=>o.value.toLowerCase()==='default')?.value??options[0].value);
 }
});
const propertyAxes = computed(() => spec.value.axes
  .filter(axis => axis.id !== 'State')
  .filter(axis => selected.value !== 'icon' || axis.id !== 'Tone' || axis.values.length > 1)
  .map(axis => axis.id === 'Size' ? {
    ...axis,
    values: [
      ...sizeOrder.filter(value => axis.values.includes(value)),
      ...axis.values.filter(value => !sizeOrder.includes(value)),
    ],
  } : axis));
const zoomOptions=[.75,1,1.25,1.5].map(value=>({value:String(value),label:value*100+'%'}));
const inspectorTabs = ['Properties', 'Content'].map(label => ({ value: label.toLowerCase(), label }));
const themeOptions=computed(()=>[{value:'default',label:'Default'},...store.config.products.map(p=>({value:p.slug,label:p.name??p.slug}))]);
const context=computed<SpecimenContext>(()=>({...sizing.value,linkedColors:!!themeResult.value,mode:store.previewMode,density:density.value,platform:platform.value,prominence:selected.value==='button'?variant.value.Prominence as SpecimenContext['prominence']:undefined,product:themeOptions.value.some(option=>option.value===preferences.product)?preferences.product:'default'}));
const glyphOptions=computed(()=>WORKBENCH_GLYPHS.filter(g=>g.label.toLowerCase().includes(glyphSearch.value.toLowerCase())||g.id===content.value.glyph).map(g=>({value:g.id,label:g.label}))),glyphDescription=computed(()=>{const glyph=WORKBENCH_GLYPHS.find(g=>g.id===content.value.glyph);return `AlmaIcons · ${glyph?.appearance} · ${glyph?.weight} · ${WORKBENCH_GLYPHS.length} bundled glyphs`;});
const visualRecipe = computed(()=>RECIPES.find(recipe=>recipe.id.toLowerCase()===entry.value.name.toLowerCase()));
const stageSheet = computed(()=>themeResult.value?.sheets.find(sheet=>sheet.id===visualRecipe.value?.id));
const useCompiled = computed(()=>!!stageSheet.value && context.value.product==='default' &&
  !(selected.value==='icon' && ['xs','xl'].includes(variant.value.Size)));
// Figma specimens share the workspace document. Limit the production sheet
// to the stage so its root declarations cannot restyle the editor controls.
watch([stageSheet,useCompiled,themeResult,tokenSpecimen,interacting],([component,enabled,theme],_,cleanup)=>{
 if(!theme || (!tokenSpecimen.value && !interacting.value) || typeof document==='undefined')return;
 const sheet=new CSSStyleSheet();
 // Bare theme selectors inside @scope only match descendants. Include the
 // stage itself so its background and the specimen use the same palette.
 const stageCss = theme.css.replaceAll(':root', ':scope')
   .replaceAll('[data-theme=', ':where(:scope, :scope *)[data-theme=');
 sheet.replaceSync('@scope (.workbench-stage) {\n'+stageCss+(enabled && component ? component.css : '')+'\n}');
 document.adoptedStyleSheets=[...document.adoptedStyleSheets,sheet];
 cleanup(()=>{document.adoptedStyleSheets=document.adoptedStyleSheets.filter(item=>item!==sheet)});
},{immediate:true});
const backgroundStyle = usePreviewBackground(() => preferences.background, () => ({
  mode: store.previewMode,
  product: tokenSpecimen.value ? context.value.product : 'default',
  linkedColors: !!themeResult.value,
}));
watch([themeResult, () => store.previewAppearance, density, platform, () => preferences.zoom], syncPreview, { flush: 'post' });
watch(backgroundStyle, syncBackground, { flush: 'post' });
function reset() {
  trialProps.value = {};
  if (props.composition) emit('edit', selected.value);
  path.value = [];
  delete sizes[selected.value];
  preferences.zoom = 1;
  preferences.background = 'checker';
  if (!tokenSpecimen.value) {
    if (selected.value === 'segmentedControl') segments.value = defaultSegments();
    resetExample();
    previewReset.value++;
    return;
  }
  preferences.variants[spec.value.id] = previewDefaults(spec.value.id);
  contentByComponent[spec.value.id] = contentDefaults(spec.value.id);
  preferences.product = 'default';
  adjustment.value = '';
}

defineExpose({
  applyCanvasVariant,
  focusHeading: () => heading.value?.focus(),
  preview: computed(() => ({
    entity: selected.value, label: entry.value.label, density: density.value, platform: platform.value,
    specimen: tokenSpecimen.value ? resolved.value : undefined,
  })),
});
</script>
