<template>
<div class="components-workbench" :class="{'workbench-with-inspector': tokenSpecimen && editorSection === 'setup', 'workbench-in-workspace': workspace&&!catalogVisible}">
 <nav v-if="!workspace||catalogVisible" class="workbench-catalog" aria-label="Component catalog">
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
     @click="select(item.id)"
    >{{ item.label }}</Button>
   </section>
   <p v-if="!filteredCount">No components found</p>
  </div>
 </nav>
 <div class="workbench-main">
  <DocumentationTabs v-model="editorSection" :documentation="documentation" label="Component editor sections">
  <Text v-if="!tokenSpecimen" variant="label-sm" color="secondary">{{ entry.group === 'Templates' ? 'QCode auth' : 'Alma Vue default profile' }}</Text>
  <div class="workbench-toolbar">
   <Field v-if="tokenSpecimen && themeOptions.length > 1" label="Theme"><EnumTokenCell v-model="preferences.product" :options="themeOptions" label="Specimen theme"/></Field>
   <Field label="Mode"><EnumTokenCell v-model="store.previewAppearance" :options="tokenSpecimen?store.appearanceOptions:modeOptions" label="Specimen appearance mode"/></Field>
   <Field class="workbench-zoom-field" label="Zoom"><EnumTokenCell :model-value="String(preferences.zoom)" :options="zoomOptions" label="Specimen zoom" @update:model-value="preferences.zoom=Number($event)"/></Field>
   <Button size="sm" intent="action" treatment="transparent" @click="reset">Reset specimen</Button>
   <Button v-if="tokenSpecimen" size="sm" intent="action" treatment="transparent" :aria-expanded="inspectorOpen" @click="inspectorOpen=true">Inspector</Button>
  </div>
  <div v-if="tokenSpecimen" class="workbench-stage" :style="stageStyle">
   <div class="workbench-stage__zoom" :style="{zoom:preferences.zoom,width:(100/preferences.zoom)+'%'}">
    <ComponentSpecimen :id="tokenSpecimen" :variant="variant" :content="content" :natural="preferences.natural" :context="context" @variant="change" @resolved="resolved=$event"/>
   </div>
  </div>
  <iframe
   v-else
   :key="`${selected}:${previewReset}`"
   ref="previewFrame"
   class="workbench-demo-frame"
   :src="previewUrl"
   :title="`${entry.label} preview`"
   :style="{ height: entry.group === 'Templates' && previewHeight ? `${previewHeight}px` : undefined }"
   @load="loadPreview"
  />
  <p v-if="adjustment" class="workbench-adjustment" role="status">{{adjustment}}</p>
  </DocumentationTabs>
 </div>
 <aside v-if="tokenSpecimen" v-show="editorSection==='setup'" class="workbench-inspector" aria-label="Component inspector"><Tabs v-model="inspector" :items="inspectorTabs" label="Editor sections" list-only/>
 <section v-if="inspector==='properties'" class="workbench-fields"><Field v-if="spec.axes.some(axis=>axis.id==='State')" label="State"><EnumTokenCell :model-value="preferences.natural?'natural':variant.State" :options="[{value:'natural',label:'Natural'},...spec.axes.find(axis=>axis.id==='State')!.values.map(value=>({value,label:value}))]" label="Specimen state" @update:model-value="setVisualState"/></Field><Field v-for="axis in propertyAxes" :key="axis.id" :label="axis.id"><EnumTokenCell :model-value="variant[axis.id]" :options="axis.values.map(value=>({value,label:value}))" :label="`${spec.name} ${axis.id}`" @update:model-value="change(axis.id,$event)"/></Field><details class="workbench-environment"><summary>Preview context · {{density}} · {{platform}}</summary><small>Preview only</small><Field label="Density"><EnumTokenCell v-model="density" :options="densityOptions" label="Specimen density"/></Field><Field label="Platform"><EnumTokenCell v-model="platform" :options="platformOptions" label="Specimen platform"/></Field><Field label="Context"><EnumTokenCell v-model="preferences.background" :options="backgroundOptions" label="Specimen background"/></Field></details></section>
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
import {computed,onBeforeUnmount,reactive,ref,useTemplateRef,watch} from 'vue';
import {Text,Button,TextInput,Field,Tabs,SegmentedControl} from '@alma-tokens/ds-vue';
import {catalogEntries,catalogGroups,type CatalogId} from '../workbench/catalog/entries';
import DocumentationTabs from '../documentation/DocumentationTabs.vue';
import {componentDocumentation} from '../documentation/componentDocumentation';
import {useThemeBuilderStore} from '../store';import PreviewInspector from '../components/workspace/PreviewInspector.vue';import EnumTokenCell from '../components/token-editor/EnumTokenCell.vue';import BooleanTokenCell from '../components/token-editor/BooleanTokenCell.vue';import ComponentSpecimen from '../workbench/ComponentSpecimen.vue';import {WORKBENCH_GLYPHS} from '../workbench/icons';import {componentSpecification,changeVariant,readWorkbenchPreferences,defaultContent,type ComponentId,type SpecimenContent} from '../workbench/specifications';import type {ResolvedSpecimen,SpecimenContext} from '../workbench/resolve-specimen';import {createColorMaterializer} from '../../color-materialization';import {appearancePath} from '../token-architecture';import type {DensityModeId,PlatformModeId} from '../theme-axes';

defineProps<{workspace?:boolean;catalogVisible?:boolean}>();
const store = useThemeBuilderStore();
const preferences = reactive(readWorkbenchPreferences(store.config.axes?.selection));
const selected = computed(() => preferences.id);
const entry = computed(() => catalogEntries.find(item => item.id === selected.value)!);
const documentation=computed(()=>componentDocumentation(entry.value.name,entry.value.label));
const editorSection=ref('setup');
const tokenSpecimen = computed(() => entry.value.tokenSpecimen);
watch(tokenSpecimen,value=>{if(!value&&store.isContrastAppearance)store.previewAppearance=store.previewMode;},{immediate:true});
const spec = computed(() => componentSpecification(tokenSpecimen.value ?? 'button'));
const search = ref('');
const glyphSearch = ref('');
const inspector = ref('properties');
const inspectorOpen = ref(false);
const resolved = ref<ResolvedSpecimen>();
const adjustment = ref('');
const previewFrame = useTemplateRef('previewFrame');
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

function syncPreview() {
  const root = previewFrame.value?.contentDocument?.documentElement;
  if (!root) return;
  root.dataset.theme = store.previewMode;
  root.style.colorScheme = store.previewMode;
  root.style.zoom = String(preferences.zoom);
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
watch([() => store.previewMode, () => preferences.zoom], syncPreview, { flush: 'post' });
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
function contentDefaults(id:ComponentId){return {...defaultContent(),leading:id==='button',trailing:id==='button',title:id==='tooltip'?'Tooltip title':'Card title',open:id==='tooltip'};}
function ensure(id:ComponentId){preferences.variants[id]??={...componentSpecification(id).defaults};contentByComponent[id]??=contentDefaults(id);}
if (tokenSpecimen.value) ensure(tokenSpecimen.value);
const variant = computed(() => preferences.variants[spec.value.id]!);
const content = computed(() => contentByComponent[spec.value.id]!);
const stateAxes = computed(() => spec.value.axes.filter(axis => ['State','Disabled','IsError','IsSuccess','IsMasked'].includes(axis.id)));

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
  select(target.dataset.catalogId as CatalogId);
}

function select(id: CatalogId) {
  const item = catalogEntries.find(entry => entry.id === id);
  if (!item) return;
  if (item.tokenSpecimen) ensure(item.tokenSpecimen);
  editorSection.value = 'setup';
  preferences.id = id;
  inspectorOpen.value = false;
  adjustment.value = '';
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
  .map(axis => axis.id === 'Size' ? {
    ...axis,
    values: [
      ...sizeOrder.filter(value => axis.values.includes(value)),
      ...axis.values.filter(value => !sizeOrder.includes(value)),
    ],
  } : axis));
const modeOptions=[{value:'light',label:'Light'},{value:'dark',label:'Dark'}],backgroundOptions=['page','canvas','panel'].map(value=>({value,label:value})),zoomOptions=[.75,1,1.25,1.5].map(value=>({value:String(value),label:value*100+'%'})),inspectorTabs=['Properties','States','Content'].map(label=>({value:label.toLowerCase(),label})),interactionOptions=[{value:'pinned',label:'Pinned'},{value:'natural',label:'Natural'}];
const densityOptions=computed(()=>Object.keys(store.config.axes?.density??{}).map(value=>({value,label:value}))),platformOptions=computed(()=>Object.keys(store.config.axes?.platform??{}).map(value=>({value,label:value})));
const density=computed({get:()=>preferences.density&&store.config.axes?.density[preferences.density]?preferences.density:store.config.axes!.selection.density,set:(value:string)=>{if(value in store.config.axes!.density)preferences.density=value as DensityModeId;}}),platform=computed({get:()=>preferences.platform&&store.config.axes?.platform[preferences.platform]?preferences.platform:store.config.axes!.selection.platform,set:(value:string)=>{if(value in store.config.axes!.platform)preferences.platform=value as PlatformModeId;}});
const themeOptions=computed(()=>[{value:'default',label:'Default'},...store.config.products.map(p=>({value:p.slug,label:p.name??p.slug}))]);
const context=computed<SpecimenContext>(()=>({mode:store.previewMode,density:density.value,platform:platform.value,prominence:selected.value==='button'?variant.value.Prominence as SpecimenContext['prominence']:undefined,product:themeOptions.value.some(option=>option.value===preferences.product)?preferences.product:'default'}));
const glyphOptions=computed(()=>WORKBENCH_GLYPHS.filter(g=>g.label.toLowerCase().includes(glyphSearch.value.toLowerCase())||g.id===content.value.glyph).map(g=>({value:g.id,label:g.label}))),glyphDescription=computed(()=>{const glyph=WORKBENCH_GLYPHS.find(g=>g.id===content.value.glyph);return `AlmaIcons · ${glyph?.appearance} · ${glyph?.weight} · ${WORKBENCH_GLYPHS.length} bundled glyphs`;});
const stageStyle=computed(()=>{try{const g=store.generated,materializer=createColorMaterializer(g.canonicalTheme.map(t=>({...t,id:appearancePath(t)})),[...g.colors,...g.colorRoles],g.foundations,store.config.opacity),c=materializer.resolve(`theme/default/archetypes/${preferences.background}/background`,store.previewMode);return {...resolved.value?.styles.stage,background:`rgba(${c.r*255},${c.g*255},${c.b*255},${c.a})`};}catch{return resolved.value?.styles.stage;}});
function setVisualState(value:string){preferences.natural=value==='natural';if(!preferences.natural)change('State',value);}
function reset() {
  preferences.zoom = 1;
  if (!tokenSpecimen.value) {
    previewReset.value++;
    return;
  }
  preferences.variants[spec.value.id] = { ...spec.value.defaults };
  contentByComponent[spec.value.id] = contentDefaults(spec.value.id);
  preferences.natural = true;
  preferences.density = store.config.axes!.selection.density;
  preferences.platform = store.config.axes!.selection.platform;
  preferences.background = 'page';
  preferences.product = 'default';
  adjustment.value = '';
}

watch(preferences, () => {
  try { localStorage.setItem('alma.components.v1', JSON.stringify(preferences)); }
  catch { /* Storage can be unavailable. */ }
}, {deep:true});

defineExpose({
  selection: selected,
  navigation: [],
  preview: computed(() => ({ entity: selected.value, label: entry.value.label })),
  navigate: (id: string) => select(id as CatalogId),
});
</script>
