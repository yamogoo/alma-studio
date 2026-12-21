<template>
<div class="components-workbench" :class="{'workbench-with-inspector': (tokenSpecimen || editableContent) && editorSection === 'setup'}">
 <nav class="workbench-catalog" aria-label="Component catalog">
  <Button size="sm" intent="action" treatment="transparent" @click="emit('overview')">
   <template #leading-slot><span aria-hidden="true">←</span></template>All components
  </Button>
  <TextInput v-model="search" placeholder="Search components" aria-label="Search component catalog"/>
  <small>{{ filteredCount }} {{ filteredCount === 1 ? 'component' : 'components' }}</small>
  <div ref="catalogList" class="workbench-catalog-list" @keydown="catalogKeys">
   <section v-for="{group, entries} in filteredGroups" :key="group" :aria-label="group">
    <Text as="h3" variant="label-sm" color="secondary">{{ group }}</Text>
    <Button
     v-for="item in entries" :key="item.id" intent="action"
     :treatment="item.id === selected ? 'subtle' : 'transparent'"
     :data-catalog-id="item.id" :aria-current="selected === item.id ? 'page' : undefined"
     :tabindex="item.id === catalogTabStop ? 0 : -1"
     @click="emit('select', item.id)"
    >{{ item.label }}</Button>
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
  <DocumentationTabs v-model="editorSection" :documentation="documentation" label="Component editor sections">
  <Text v-if="!tokenSpecimen" variant="label-sm" color="secondary">{{ themeError || (pending ? 'Updating tokens…' : 'Project theme') }}</Text>
  <div class="workbench-toolbar">
   <Field v-if="tokenSpecimen && themeOptions.length > 1" label="Theme"><EnumTokenCell v-model="preferences.product" :options="themeOptions" label="Specimen theme"/></Field>
   <Field class="workbench-zoom-field" label="Zoom"><EnumTokenCell :model-value="String(preferences.zoom)" :options="zoomOptions" label="Specimen zoom" @update:model-value="preferences.zoom=Number($event)"/></Field>
   <Button size="sm" intent="action" treatment="transparent" @click="reset">Reset specimen</Button>
   <Button v-if="tokenSpecimen" size="sm" intent="action" treatment="transparent" :aria-expanded="inspectorOpen" @click="inspectorOpen=true">Inspector</Button>
  </div>
  <div v-if="tokenSpecimen" class="workbench-stage" :style="stageStyle">
   <div class="workbench-stage__zoom" :style="{zoom:preferences.zoom,width:(100/preferences.zoom)+'%'}">
    <MaterialStage :enabled="showMaterial" :config="materials" :mode="store.previewMode">
    <ComponentSpecimen :id="tokenSpecimen" :variant="variant" :content="content" :natural="preferences.natural" :context="context" @variant="change" @resolved="resolved=$event"/>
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
  <details v-if="materialOwner" class="material-settings">
   <summary>Material · {{ materialOwner }} · {{ materialId ?? 'Inherit' }}</summary>
   <MaterialEditor :key="materialOwner" :owner="materialOwner" />
  </details>
  <p v-if="adjustment"  class="workbench-adjustment" role="status">{{adjustment}}</p>
  </DocumentationTabs>
 </div>
 <aside v-if="editableContent && editorSection === 'setup'" class="workbench-inspector" aria-label="Component inspector">
  <SlotProperties v-if="mediaExample" :key="selected" class="workbench-fields" :slot="mediaExample" :label="entry.label" @edit="media[selected] = $event" />
  <template v-else>
   <SizingFields v-model="sizing" :axes="sizingControls" />
   <ComponentSlots v-if="hasSlots" :key="selected" :item="{ component: selected, slots: assignments[selected] }" @edit="assignments[selected] = $event.slots" />
  </template>
 </aside>
 <aside v-if="tokenSpecimen" v-show="editorSection==='setup'" class="workbench-inspector" aria-label="Component inspector"><Tabs v-model="inspector" :items="inspectorTabs" label="Editor sections" list-only/>
 <section v-if="inspector==='properties'" class="workbench-fields"><Field v-if="spec.axes.some(axis=>axis.id==='State')" label="State"><EnumTokenCell :model-value="preferences.natural?'natural':variant.State" :options="[{value:'natural',label:'Natural'},...spec.axes.find(axis=>axis.id==='State')!.values.map(value=>({value,label:value}))]" label="Specimen state" @update:model-value="setVisualState"/></Field><Field v-for="axis in propertyAxes" :key="axis.id" :label="axis.id"><EnumTokenCell :model-value="variant[axis.id]" :options="axis.values.map(value=>({value,label:value}))" :label="`${spec.name} ${axis.id}`" @update:model-value="change(axis.id,$event)"/></Field><SizingFields v-model="sizing" :axes="sizingControls" /><Field label="Context"><EnumTokenCell v-model="preferences.background" :options="backgroundOptions" label="Specimen background"/></Field></section>
 <section v-else-if="inspector==='states'" class="workbench-fields"><SegmentedControl :model-value="preferences.natural?'natural':'pinned'" :items="interactionOptions" label="Interaction mode" @update:model-value="preferences.natural=$event==='natural'"/><Field v-for="axis in stateAxes" :key="axis.id" :label="axis.id"><EnumTokenCell :model-value="variant[axis.id]" :options="axis.values.map(value=>({value,label:value}))" :label="`${spec.name} ${axis.id}`" @update:model-value="change(axis.id,$event)"/></Field><BooleanTokenCell v-if="selected==='tooltip'" v-model="content.open" label="Open tooltip"/></section>
 <section v-else-if="inspector==='content'" class="workbench-fields">
  <Field v-if="selected==='button'" label="Label"><TextInput v-model="content.label" aria-label="Button label"/></Field>
  <template v-if="['input','textInput','passwordInput'].includes(selected)"><Field label="Value"><TextInput v-model="content.value" :type="selected==='passwordInput'?'password':'text'" aria-label="Specimen input value"/></Field><Field label="Placeholder"><TextInput v-model="content.placeholder" aria-label="Specimen placeholder"/></Field></template>
  <template v-if="['button','input'].includes(selected)"><BooleanTokenCell v-model="content.leading" label="Leading slot"/><BooleanTokenCell v-model="content.trailing" label="Trailing slot"/></template>
  <BooleanTokenCell v-if="selected==='button'" v-model="content.showLabel" label="Show label"/><BooleanTokenCell v-if="selected==='input'" v-model="content.actions" label="Show actions"/>
  <template v-if="['button','input','icon'].includes(selected)"><TextInput v-model="glyphSearch" placeholder="Search AlmaIcons" aria-label="Search AlmaIcons glyphs"/><EnumTokenCell v-model="content.glyph" :options="glyphOptions" label="AlmaIcons glyph"/><small>{{glyphDescription}}</small></template>
  <template v-if="selected==='card'||selected==='tooltip'"><Field label="Title"><TextInput v-model="content.title" aria-label="Specimen title"/></Field><Field label="Description"><TextInput v-model="content.description" aria-label="Specimen description"/></Field></template>
  <template v-if="selected==='card'"><BooleanTokenCell v-model="content.header" label="Show header"/><BooleanTokenCell v-model="content.showFooter" label="Show footer"/><Field label="Content"><TextInput v-model="content.body" aria-label="Card content"/></Field><Field label="Footer"><TextInput v-model="content.footer" aria-label="Card footer"/></Field></template>
 </section>
 </aside><PreviewInspector v-if="tokenSpecimen&&inspectorOpen&&resolved" :dependencies="resolved.dependencies" :errors="resolved.errors" :notes="resolved.notes" :styles="resolved.styles" :context="context" @close="inspectorOpen=false"/></div></template>
<script setup lang="ts">
import {computed,onBeforeUnmount,onMounted,reactive,ref,useTemplateRef,watch} from 'vue';
import {Text,Button,TextInput,Field,Tabs,SegmentedControl,Select} from '@alma-tokens/ds-vue';
import {catalogEntries,catalogGroups,type CatalogId} from '../workbench/catalog/entries';
import { materialOwners, resolveMaterial } from '@alma-tokens/tokens/materials';
import MaterialStage from '../workbench/MaterialStage.vue';
import MaterialEditor from '../components/token-editor/MaterialEditor.vue';
import SlotProperties from '../workbench/product/SlotProperties.vue';
import SizingFields from '../workbench/product/SizingFields.vue';
import { newSlot, sizingAxes } from '../workbench/product/axes';
import ComponentSlots from '../workbench/product/ComponentSlots.vue';
import { slotsByComponent } from '../workbench/product/slots';
import type { Composition, SlotComponent } from '../workbench/product/brand';
import DocumentationTabs from '../documentation/DocumentationTabs.vue';
import {componentDocumentation} from '../documentation/componentDocumentation';
import {useThemeBuilderStore} from '../store';import PreviewInspector from '../components/workspace/PreviewInspector.vue';import EnumTokenCell from '../components/token-editor/EnumTokenCell.vue';import BooleanTokenCell from '../components/token-editor/BooleanTokenCell.vue';import ComponentSpecimen from '../workbench/ComponentSpecimen.vue';import {WORKBENCH_GLYPHS} from '../workbench/icons';import {componentSpecification,changeVariant,validateVariant,readWorkbenchPreferences,defaultContent,type ComponentId,type SpecimenContent} from '../workbench/specifications';import type {ResolvedSpecimen,SpecimenContext} from '../workbench/resolveSpecimen';import {useTokenAuthoring} from '../useTokenAuthoring';
import { buttonPreview } from '../workbench/catalog/previewDefaults';
import type { usePreviewTheme } from '../workbench/previewTheme';
import {previewPlaneBackground} from '../workbench/appearancePalette';
import type {DensityModeId,PlatformModeId} from '../themeAxes';
import type { Values } from '../workbench/product/contracts/model';

const props = defineProps<{
  componentId: CatalogId;
  density: DensityModeId;
  platform: PlatformModeId;
  theme: ReturnType<typeof usePreviewTheme>;
}>();
const emit = defineEmits<{ select: [id: CatalogId]; overview: [] }>();
const heading = useTemplateRef('heading');
const density = computed(() => props.density);
const platform = computed(() => props.platform);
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
const documentation=computed(()=>componentDocumentation(entry.value.name,entry.value.label));
const editorSection=ref('setup');
const tokenSpecimen = computed(() => entry.value.tokenSpecimen);
const media = reactive<Partial<Record<CatalogId, SlotComponent>>>({
  image: newSlot('image', false), almaBrand: newSlot('almaBrand', false),
});
const mediaExample = computed(() => media[selected.value]);
const sizingControls = computed(() => sizingAxes(selected.value, true));
type Sizing = Pick<SpecimenContext, 'typography' | 'iconSize'>;
const sizes = reactive<Partial<Record<CatalogId, Sizing>>>({});
const sizing = computed({
  get: () => sizes[selected.value] ?? {},
  set: (value: Sizing) => { sizes[selected.value] = value; },
});
const hasSlots = computed(() => slotsByComponent.get(selected.value)?.some(slot => !slot.managed));
const editableContent = computed(() => !!mediaExample.value || (!tokenSpecimen.value && (hasSlots.value || sizingControls.value.length > 0)));
const assignments = reactive<Partial<Record<CatalogId, Composition['slots']>>>({});
const spec = computed(() => componentSpecification(tokenSpecimen.value ?? 'button'));
const search = ref('');
const glyphSearch = ref('');
const inspector = ref('properties');
const inspectorOpen = ref(false);
const resolved = ref<ResolvedSpecimen>();
const adjustment = ref('');
const previewFrame = useTemplateRef('previewFrame');
function syncSlots() {
  if (!editableContent.value && !materialOwner.value) return;
  const slots = assignments[selected.value];
  previewFrame.value?.contentWindow?.postMessage({
    sizing: { ...sizing.value },
    variant: mediaExample.value ? { ...mediaExample.value.props, ...mediaExample.value.image } : undefined,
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
watch([() => assignments[selected.value], mediaExample, sizing, materials, () => store.previewMode], syncSlots);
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
    ),
  })).filter(group => group.entries.length);
});
const visibleEntries = computed(() => filteredGroups.value.flatMap(group => group.entries));
const filteredCount = computed(() => visibleEntries.value.length);
const catalogTabStop = computed(() => visibleEntries.value.find(item => item.id === selected.value)?.id ?? visibleEntries.value[0]?.id);

const { apply, result: themeResult, pending, error: themeError } = props.theme;
function syncPreview() {
  const doc = previewFrame.value?.contentDocument;
  if (doc) apply(doc, density.value, platform.value, String(preferences.zoom));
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

watch([catalogList, selected, search], ([list]) => {
  const active = list?.querySelector('[aria-current="page"]');
  if (!list || !active) return;
  const viewport = list.getBoundingClientRect();
  const button = active.getBoundingClientRect();
  if (button.top < viewport.top || button.bottom > viewport.bottom) {
    list.scrollTop += button.top - viewport.top - (viewport.height - button.height) / 2;
  }
}, { flush: 'post' });

const contentByComponent=reactive<Partial<Record<ComponentId,SpecimenContent>>>({});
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
function ensure(id:ComponentId){preferences.variants[id]??=previewDefaults(id);contentByComponent[id]??=contentDefaults(id);}
watch(preferences, () => {
  try { localStorage.setItem('alma.components.v1', JSON.stringify(preferences)); }
  catch { /* Storage can be unavailable. */ }
}, {deep:true});

watch(selected, select, { immediate: true });
const variant = computed(() => preferences.variants[spec.value.id]!);
const content = computed(() => contentByComponent[spec.value.id]!);
const stateAxes = computed(() => spec.value.axes.filter(axis => ['State','Disabled','IsError','IsSuccess','IsMasked'].includes(axis.id)));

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

function select(id: CatalogId) {
  resolved.value = undefined;
  if (tokenSpecimen.value) ensure(tokenSpecimen.value);
  if (!visibleEntries.value.some(item => item.id === id)) search.value = '';
  editorSection.value = 'setup';
  preferences.id = id;
  inspectorOpen.value = false;
  adjustment.value = '';
}

function applyCanvasVariant(selection: Values) {
  editorSection.value = 'setup';
  inspectorOpen.value = false;
  adjustment.value = '';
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
  preferences.natural = true;
  inspector.value = 'properties';
}

function change(axis: string, value: string) {
  const next = changeVariant(spec.value, variant.value, axis, value);
  preferences.variants[spec.value.id] = next.selection;
  adjustment.value = next.adjusted.length
    ? `Adjusted ${next.adjusted.map(key => `${key} → ${next.selection[key]}`).join(', ')} to a supported variant.`
    : '';
}

const sizeOrder = ['xl', 'lg', 'md', 'sm', 'xs'];
const propertyAxes = computed(() => spec.value.axes
  .filter(axis => !['State', 'Disabled', 'IsError', 'IsSuccess', 'IsMasked'].includes(axis.id))
  .filter(axis => selected.value !== 'icon' || axis.id !== 'Tone' || axis.values.length > 1)
  .map(axis => axis.id === 'Size' ? {
    ...axis,
    values: [
      ...sizeOrder.filter(value => axis.values.includes(value)),
      ...axis.values.filter(value => !sizeOrder.includes(value)),
    ],
  } : axis));
const backgroundOptions=['page','canvas','panel'].map(value=>({value,label:value})),zoomOptions=[.75,1,1.25,1.5].map(value=>({value:String(value),label:value*100+'%'})),inspectorTabs=['Properties','States','Content'].map(label=>({value:label.toLowerCase(),label})),interactionOptions=[{value:'pinned',label:'Pinned'},{value:'natural',label:'Natural'}];
watch([themeResult, () => store.previewAppearance, density, platform, () => preferences.zoom], syncPreview, { flush: 'post' });
const themeOptions=computed(()=>[{value:'default',label:'Default'},...store.config.products.map(p=>({value:p.slug,label:p.name??p.slug}))]);
const context=computed<SpecimenContext>(()=>({...sizing.value,mode:store.previewMode,density:density.value,platform:platform.value,prominence:selected.value==='button'?variant.value.Prominence as SpecimenContext['prominence']:undefined,product:themeOptions.value.some(option=>option.value===preferences.product)?preferences.product:'default'}));
const glyphOptions=computed(()=>WORKBENCH_GLYPHS.filter(g=>g.label.toLowerCase().includes(glyphSearch.value.toLowerCase())||g.id===content.value.glyph).map(g=>({value:g.id,label:g.label}))),glyphDescription=computed(()=>{const glyph=WORKBENCH_GLYPHS.find(g=>g.id===content.value.glyph);return `AlmaIcons · ${glyph?.appearance} · ${glyph?.weight} · ${WORKBENCH_GLYPHS.length} bundled glyphs`;});
const catalog=useTokenAuthoring();
const stageStyle=computed(()=>{
  const {background,...stage}=resolved.value?.styles.stage??{};
  return {...stage,backgroundColor:previewPlaneBackground(catalog.resolved,store.previewMode,context.value.product,preferences.background)};
});
function setVisualState(value:string){preferences.natural=value==='natural';if(!preferences.natural)change('State',value);}
function reset() {
  delete sizes[selected.value];
  preferences.zoom = 1;
  if (!tokenSpecimen.value) {
    if (mediaExample.value) media[selected.value] = newSlot(selected.value, false);
    delete assignments[selected.value];
    previewReset.value++;
    return;
  }
  preferences.variants[spec.value.id] = previewDefaults(spec.value.id);
  contentByComponent[spec.value.id] = contentDefaults(spec.value.id);
  preferences.natural = true;
  preferences.background = 'page';
  preferences.product = 'default';
  adjustment.value = '';
}

defineExpose({
  applyCanvasVariant,
  focusHeading: () => heading.value?.focus(),
  preview: computed(() => ({
    entity: selected.value, label: entry.value.label, density: density.value,
    specimen: tokenSpecimen.value ? resolved.value : undefined,
  })),
});
</script>
