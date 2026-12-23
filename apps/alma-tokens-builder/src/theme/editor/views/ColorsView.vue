<template>
  <Section as="div" layout="content" class="tb-view palette-manager specialized-editor">
    <div class="token-editor-layout palette-layout">
    <div class="token-editor-toolbar palette-toolbar">
      <SearchInput size="sm" v-model="query" shortcut="⌘K" class="palette-search" aria-label="Search palettes" />
    </div>
    <div class="token-editor-content palette-content">
      <DocumentationTabs v-model="editorSection" :documentation="documentation" label="Color editor sections" :scroll-on-change="false">
        <div class="palette-settings">
          <Field label="Generation method">
            <Select :model-value="store.config.colors.profile" :items="profiles" aria-label="Color generation method" radius-strategy="system" @update:model-value="setGenerationMethod" />
          </Field>
          <Field label="Scale steps">
            <Select :disabled="changingScale" :model-value="globalScale" :items="globalScaleOptions" aria-label="Scale for all colors" :title="store.config.colors.steps.join(' – ')" radius-strategy="system" @update:model-value="setGlobalScale" />
          </Field>
        </div>
        <Text v-if="error" as="p" variant="body-sm" color="error" role="alert">{{ error }}</Text>
        <div class="palette-grid-frame">
          <div class="palette-grid">
            <article
              v-for="source in visibleSources"
              ref="paletteCards"
              :key="source.id"
              :data-palette-id="source.id"
              class="palette-card"
              draggable="true"
              @dragstart="onDragStart(source.id, $event)"
              @dragover="onDragOver"
              @drop="onDrop(store.config.colors.sources.indexOf(source), $event)"
              @dragend="onDragEnd"
            >
              <div class="palette-card-fields">
                <Field label="Name" class="palette-card-field">
                  <div class="palette-name" @input="editName(source, $event)" @focusout="commitName(source)"
                    @keydown.enter.capture="acceptName(source, $event)" @keyup.esc="resetName(source, $event)">
                    <Select
                      :key="[source.name, nameReset[source.id]].join(':')"
                      :model-value="source.name"
                      :items="paletteNames"
                      :aria-label="source.role + ' palette name'"
                      searchable creatable
                      @update:model-value="commitName(source, $event)"
                    />
                    <span v-if="linkedRoles(source)" class="palette-link" role="img"
                      :title="linkedRoles(source)" :aria-label="linkedRoles(source)">
                      <LinkIcon aria-hidden="true" />
                    </span>
                  </div>
                </Field>
                <Field label="Role" class="palette-card-field">
                  <SemanticRoleSelect
                    :model-value="source.role"
                    :label="source.name + ' color role'"
                    :current-color="source.hex"
                    :role-swatch-by-role="roleSwatchByRole"
                    compact
                    @update:model-value="changeRole(source, String($event))"
                  />
                </Field>
              </div>
              <div class="palette-seed-surface" :style="{ '--seed-color': source.hex, '--seed-foreground': seedForeground(source.hex) }">
                <Button
                  class="palette-seed-button"
                  size="lg"
                  intent="neutral"
                  treatment="transparent"
                  :aria-label="'Edit ' + source.name + ' seed color'"
                  @click="openPalette(source.id)"
                >
                  <Text as="span" variant="code-sm">{{ seedOklchLabel(source.hex) }}</Text>
                  <Text as="span" variant="code-sm">{{ source.hex.toUpperCase() }}</Text>
                </Button>
                <IconButton
                  class="palette-delete-button"
                  size="sm"
                  intent="neutral"
                  treatment="transparent"
                  radius-strategy="full"
                  :label="'Delete ' + source.name + ' palette'"
                  @click="requestRemoval(source.id)"
                >
                  <DeleteIcon aria-hidden="true" />
                </IconButton>
              </div>
              <Card class="palette-card-description">
                <Text as="p" variant="body-sm" color="secondary">{{ describeColorRole(source.role) }}</Text>
              </Card>
            </article>
            <Button class="palette-add-card" intent="neutral" treatment="transparent" size="lg" @click="add">
              <PlusIcon class="palette-add-icon" aria-hidden="true" />
              <Text variant="label-sm">Add role</Text>
            </Button>
          </div>
        </div>
        <p v-if="!visibleSources.length" class="matrix-empty">No palettes match this selection.</p>
      </DocumentationTabs>
    </div>

    </div>

    <Teleport v-if="detailsPalette" to="body">
      <WorkspaceDialog :title="detailsPalette.name + ' palette'" @close="closePalette">
        <div class="palette-detail-settings">
          <Text v-if="linkedRoles(detailsPalette)" as="p" variant="body-sm">{{ linkedRoles(detailsPalette) }}</Text>
          <Field label="Seed color">
            <ColorTokenCell
              :model-value="seedDrafts[detailsPalette.id] ?? detailsPalette.hex"
              :label="detailsPalette.name + ' seed color'"
              @update:model-value="setSeed(detailsPalette, $event)"
              @focusout="checkSeed(detailsPalette)"
              @keydown.esc="delete seedDrafts[detailsPalette.id]; error = ''"
            />
          </Field>
        </div>
        <div class="palette-detail-values">
          <Button size="sm" intent="neutral" treatment="transparent" @click="copy(oklch(detailsPalette.hex))">Copy OKLCH</Button>
          <Button size="sm" intent="neutral" treatment="transparent" @click="copy(detailsPalette.hex)">Copy HEX</Button>
          <Text as="span" variant="body-sm" role="status">{{ copyStatus }}</Text>
        </div>
        <Text v-if="error" as="p" variant="body-sm" color="error" role="alert">{{ error }}</Text>
        <Text v-if="store.config.colors.recovery?.palettes.some(palette => palette.name === detailsPalette?.name)" as="p" variant="body-sm">Sampled stops preserved by document recovery.</Text>
        <Text v-if="waitingForScale" as="p" variant="body-sm" role="status">Updating tones…</Text>
        <PalettePreview
          v-else
          :aria-label="detailsPalette.name + ' tonal scale'"
          :items="tokens(detailsPalette).map(token => ({ id: token.name, name: token.name, color: token.hex, label: String(token.step) }))"
          layout="grid"
          :swatch-size="`var(--${dsPrefix}-sizing-archetype-control-md-height)`"
          @select="selectTone(detailsPalette.id, $event.id)"
        />
        <section v-if="currentSwatch && selectedSwatch?.sourceId === detailsPalette.id" class="palette-swatch-inspector">
          <header>
            <Text as="b" variant="label-md">{{ currentSwatch.name }}</Text>
            <Button size="sm" intent="neutral" treatment="transparent" @click="selectedSwatch = undefined">Close swatch</Button>
          </header>
          <i :style="{ background: currentSwatch.hex }" />
          <Text as="code" variant="code-sm">{{ oklch(currentSwatch.hex) }}</Text>
          <Text as="code" variant="code-sm">{{ currentSwatch.hex }}</Text>
          <Text as="span" variant="body-sm" color="secondary">Tone {{ currentSwatch.step }} · primitive reference</Text>
          <div class="matrix-tools">
            <Button size="sm" intent="neutral" treatment="transparent" @click="copy(oklch(currentSwatch.hex))">Copy OKLCH</Button>
            <Button size="sm" intent="neutral" treatment="transparent" @click="copy(currentSwatch.name)">Copy path</Button>
            <Button size="sm" intent="neutral" treatment="transparent" @click="copy(currentSwatch.hex)">Copy HEX</Button>
            <Button size="sm" intent="neutral" treatment="transparent" @click="inspected = currentSwatch.name; closePalette()">Inspect references</Button>
          </div>
        </section>
        <div class="matrix-tools">
          <Button size="sm" intent="neutral" treatment="transparent" @click="usageLimit = 100; usageSource = detailsPalette.id; closePalette()">{{ usage(detailsPalette).length }} consumers</Button>
          <Button size="sm" intent="danger" treatment="transparent" @click="requestRemoval(detailsPalette.id)">Remove source</Button>
        </div>
      </WorkspaceDialog>
    </Teleport>
    <DependencyInspector v-if="inspected" :path="inspected" mode="light" @close="inspected = ''" />
    <Teleport v-if="usageSource" to="body">
      <WorkspaceDialog title="Palette consumers" @close="usageSource = ''">
        <template v-if="sourceById(usageSource)">
          <p>{{ sourceById(usageSource)!.name }} · {{ usage(sourceById(usageSource)!).length }} dependent tokens</p>
          <Button v-for="path in usage(sourceById(usageSource)!).slice(0, usageLimit)" :key="path" size="sm" intent="neutral" treatment="transparent" class="palette-consumer" @click="navigateToken(path)">{{ path }}</Button>
          <Button v-if="usage(sourceById(usageSource)!).length > usageLimit" size="sm" intent="neutral" treatment="transparent" @click="usageLimit += 100">Show more consumers</Button>
        </template>
      </WorkspaceDialog>
    </Teleport>
    <Teleport v-if="removing" to="body">
      <WorkspaceDialog title="Remove palette source" @close="removing = ''">
        <template v-if="sourceById(removing)">
          <p>Remove {{ sourceById(removing)!.name }} from generator configuration?</p>
          <p v-if="usage(sourceById(removing)!).length" role="alert">{{ usage(sourceById(removing)!).length }} tokens depend on this palette. Reassign their references before removal.</p>
          <div class="matrix-tools">
            <Button size="sm" :disabled="usage(sourceById(removing)!).length > 0" @click="remove">Remove unused source</Button>
            <Button size="sm" intent="neutral" treatment="transparent" @click="usageLimit = 100; usageSource = removing; removing = ''">Inspect consumers</Button>
            <Button size="sm" intent="neutral" treatment="transparent" @click="removing = ''">Cancel</Button>
          </div>
        </template>
      </WorkspaceDialog>
    </Teleport>
    <Teleport v-if="renaming" to="body">
      <WorkspaceDialog title="Rename palette" @close="cancelRename">
        <p>Rename {{ sourceById(renaming)?.name }} to {{ nameDrafts[renaming] }}? Authored primitive references and recovered role aliases will follow the new name. Source ID and colors remain preserved.</p>
        <div class="matrix-tools">
          <Button size="sm" @click="applyRename">Apply palette rename</Button>
          <Button size="sm" intent="neutral" treatment="transparent" @click="cancelRename">Cancel</Button>
        </div>
      </WorkspaceDialog>
    </Teleport>
  </Section>
</template>
<script setup lang="ts">
import LinkIcon from 'alma-icons/vue/icons/LinkOutline400';
import DocumentationTabs from '../documentation/DocumentationTabs.vue';
import {colorDocumentation} from '../documentation/tokenDocumentation';
import {Text,Section,Field,PalettePreview,Button,SearchInput,Select,Card,PlusIcon,IconButton,DeleteIcon,dsPrefix} from '@alma-tokens/ds-vue';


import {describeColorRole,isUnassignedColorRole,NO_COLOR_ROLE} from '../colorRole';
import{computed,ref,reactive,nextTick}from 'vue';import{hexToOklchCss,hexToOklchColor}from '@alma-tokens/colors';
import {seedForeground} from '../contrast';import ColorTokenCell from '../components/token-editor/ColorTokenCell.vue';import DependencyInspector from '../components/token-editor/DependencyInspector.vue';import WorkspaceDialog from '../components/workspace/WorkspaceDialog.vue';import SemanticRoleSelect from '../components/SemanticRoleSelect.vue';import{useThemeBuilderStore}from '../store';import{useTokenAuthoring}from '../useTokenAuthoring';import{copyTokenText}from '../tokenClipboard';import{paletteUsage,paletteNameProblem,renamePalette,setPaletteSeed,rawPaletteConsumers}from '../specializedEditors';import{colorPrimitiveName,colorScaleSteps,resolveColorSteps,type ColorScaleProfile,type SourceColor,type ColorToken}from '../domain';
defineProps<{workspace?:boolean}>();const store=useThemeBuilderStore(),catalog=useTokenAuthoring(),query=ref(''),selectedSource=ref(''),detailsSource=ref(''),seedDrafts=reactive<Record<string,string>>({}),nameDrafts=reactive<Record<string,string>>({}),selectedSwatch=ref<(ColorToken&{sourceId:string})>(),inspected=ref(''),usageSource=ref(''),usageLimit=ref(100),removing=ref(''),renaming=ref(''),error=ref(''),copyStatus=ref(''),draggedSourceId=ref<string|null>(null);
const methods = [
 {value:'hct',label:'HCT (MD3)'},
 {value:'oklch',label:'OKLCH (linear)'},
];
const profiles = computed(()=>methods.some(method=>method.value===store.config.colors.profile)
 ? methods
 : [...methods,{value:store.config.colors.profile,label:'Legacy palette curve',disabled:true}]);
function setGenerationMethod(method:string){
 if(method!=='oklch'&&method!=='hct')return;
 store.editTokens(()=>{store.config.colors.profile=method;});
 error.value='';
}
const scaleOptions: {value: ColorScaleProfile; label: string}[] = [
 {value:'standard',label:'0 – 50 – 100 … 950 – 1000'},
 {value:'extended',label:'0 – 25 – 50 – 100 … 950 – 975 – 1000'},
 {value:'standard50',label:'Step 50 · 21 tones'},
 {value:'extended50',label:'Step 50 + 25 and 975 · 23 tones'},
];
const globalScale = computed(() => {
 const steps = resolveColorSteps(store.config.colors);
 for (const {value:profile} of scaleOptions) {
  const expected = colorScaleSteps(profile);
  if (expected.length === steps.length && expected.every((step,index) => step === steps[index])) return profile;
 }
 return 'custom';
});
const globalScaleOptions = computed(() => globalScale.value === 'custom'
 ? [...scaleOptions,{value:'custom',label:store.config.colors.steps.join(' – '),disabled:true}]
 : scaleOptions);
const documentation=computed(()=>colorDocumentation([...new Set(store.generated.colors.map(token=>token.name.slice(0,token.name.lastIndexOf('/'))))],[...new Set(store.generated.colorRoles.map(token=>token.name.slice(0,token.name.lastIndexOf('/'))))]));
const editorSection=ref('setup');
const roleSwatchByRole=computed(()=>Object.fromEntries(store.config.colors.sources.map(source=>[source.role.trim().toLowerCase(),source.hex])));
const paletteCards = ref<HTMLElement[]>([]);
const visibleSources = computed(() => {
 const search = query.value.toLowerCase();
 return store.config.colors.sources.filter(source => `${source.name} ${source.role}`.toLowerCase().includes(search));
});
const tokenGroups=computed(()=>{const groups=new Map<string,ColorToken[]>();for(const token of store.generated.colors){const prefix=colorPrimitiveName(token.name.slice(0,token.name.lastIndexOf('/'))),items=groups.get(prefix)??[];items.push(token);groups.set(prefix,items)}for(const items of groups.values())items.sort((a,b)=>a.step-b.step);return groups});
const tokens=(source:SourceColor)=>tokenGroups.value.get(colorPrimitiveName(source.name))??[],roles=(source:SourceColor)=>store.generated.colorRoles.filter(role=>colorPrimitiveName(role.sourceRef.slice(0,role.sourceRef.lastIndexOf('/')))===colorPrimitiveName(source.name)).map(role=>role.name);
const usages=computed(()=>new Map(store.config.colors.sources.map(source=>{
 const shared=linkedRoles(source);
 const primitives=shared?[]:tokens(source).map(token=>token.name);
 const rolePaths=roles(source).filter(path=>!shared||path.startsWith(colorPrimitiveName(source.role)+'/'));
 const consumers = new Set(paletteUsage(catalog.index.value,primitives,rolePaths));
 if (!shared) {
  const colors = store.config.colors;
  for (const bindings of [colors.roles, colors.light?.roles, colors.dark?.roles]) {
   for (const [role, seed] of Object.entries(bindings ?? {})) {
    if (seed === colorPrimitiveName(source.name)) {
     const token = store.generated.colorRoles.find(row => row.name === role + '/' + row.step);
     if (token) consumers.add(token.name);
    }
   }
  }
 }
 return [source.id,[...consumers]];
})));
const usage=(source:SourceColor)=>usages.value.get(source.id)??[],sourceById=(id:string)=>store.config.colors.sources.find(source=>source.id===id);
const currentSwatch=computed(()=>store.generated.colors.find(token=>token.name===selectedSwatch.value?.name));
const oklch=hexToOklchCss;
const detailsPalette = computed(() => sourceById(detailsSource.value));
const changingScale = ref(false);
// The project edit and the worker's generated palette arrive separately.
const waitingForScale = computed(() => {
 if (changingScale.value) return true;
 if (!store.validating || !detailsPalette.value) return false;
 const palette = tokens(detailsPalette.value);
 const steps = store.config.colors.steps;
 return palette.length !== steps.length || palette.some((token,index) => token.step !== steps[index]);
});
function seedOklchLabel(hex: string) {
 if (!/^#[\da-f]{6}$/i.test(hex)) return "Invalid seed";
 const [lightness, chroma, hue] = hexToOklchColor(hex).components;
 return `OKLCH(${lightness.toFixed(3)} ${chroma.toFixed(3)} ${hue.toFixed(1)})`;
}
function openPalette(id: string) {
 if (renaming.value) return;
 detailsSource.value = id;
 selectedSwatch.value = undefined;
 copyStatus.value = '';
 error.value = '';
}
function requestRemoval(id: string) {
 if (renaming.value) return;
 removing.value = id;
 closePalette();
}
function closePalette() {
 delete seedDrafts[detailsSource.value];
 detailsSource.value = '';
 selectedSwatch.value = undefined;
 copyStatus.value = '';
}
async function copy(value:string){copyStatus.value=await copyTokenText(value)?'Copied':'Clipboard unavailable'}
function setSeed(source:SourceColor,value:string){seedDrafts[source.id]=value;if(/^#[\da-f]{6}$/i.test(value))stagePalette(source,value)}
function stagePalette(source:SourceColor,hex=source.hex){store.editTokens(()=>setPaletteSeed(store.config,source,hex));delete seedDrafts[source.id];error.value='';}
function checkSeed(source:SourceColor){if(seedDrafts[source.id]!==undefined&&!/^#[\da-f]{6}$/i.test(seedDrafts[source.id]))error.value='Enter a valid HEX seed color.'}
const nameReset=reactive<Record<string,number>>({});
const paletteGroups=computed(()=>{
 const groups=new Map<string,SourceColor[]>();
 for(const source of store.config.colors.sources){
  const key=colorPrimitiveName(source.name);
  const group=groups.get(key);
  if(group)group.push(source);
  else groups.set(key,[source]);
 }
 return groups;
});
const paletteNames=computed(()=>[...paletteGroups.value.values()].map(([source])=>({value:source.name,label:source.name})));
function linkedRoles(source:SourceColor){
 const others=paletteGroups.value.get(colorPrimitiveName(source.name))?.filter(item=>item.id!==source.id);
 return others?.length?`Linked to ${others.map(item=>item.role).join(', ')}. Seed edits apply to all linked roles.`:undefined;
}
// Escape closes the Ark popup on keydown. Restore its editable text on keyup.
function resetName(source:SourceColor,event?:KeyboardEvent){
 discardName(source);
 nameReset[source.id]=(nameReset[source.id]??0)+1;
 const container=event?.currentTarget;
 if(container instanceof HTMLElement)nextTick(()=>container.querySelector('input')?.focus());
}
function editName(source:SourceColor,event:Event){
 if(event.target instanceof HTMLInputElement)nameDrafts[source.id]=event.target.value;
}
function discardName(source:SourceColor){delete nameDrafts[source.id];error.value='';}
// Ark handles list navigation and highlighted options. Enter also accepts free text.
function acceptName(source:SourceColor,event:KeyboardEvent){
 if(event.isComposing||!(event.target instanceof HTMLInputElement)||event.target.getAttribute('aria-activedescendant'))return;
 commitName(source);
}
function commitName(source:SourceColor,value=nameDrafts[source.id]){
 if(renaming.value||value===undefined)return;
 const name=value.trim(),family=colorPrimitiveName(name);
 if(family===colorPrimitiveName(source.name)){discardName(source);return;}
 const problem=paletteNameProblem(store.config,source,name);
 if(problem){resetName(source);error.value=problem;return;}
 if(!paletteGroups.value.has(family)&&!linkedRoles(source)&&usage(source).length){
  nameDrafts[source.id]=name;
  renaming.value=source.id;
  return;
 }
 saveName(source,name);
}
function saveName(source:SourceColor,name:string){
 store.editTokens(()=>renamePalette(store.config,source,name));
 discardName(source);
 selectedSwatch.value=undefined;
}
function cancelRename(){const source=sourceById(renaming.value);if(source)resetName(source);renaming.value='';}
function applyRename(){
 const source=sourceById(renaming.value);
 if(source)saveName(source,nameDrafts[source.id]);
 renaming.value='';
}
function changeRole(source:SourceColor,role:string){
 const old=colorPrimitiveName(source.role),next=isUnassignedColorRole(role)?NO_COLOR_ROLE:colorPrimitiveName(role);
 if(next===old)return;
 const transfer=!isUnassignedColorRole(role)&&store.config.colors.sources.some(other=>other.id!==source.id&&colorPrimitiveName(other.role)===next);
 if(!transfer){
 const previousRoles=isUnassignedColorRole(source.role)?[]:roles(source).filter(path=>path.startsWith(old+'/'));
 if(previousRoles.some(path=>paletteUsage(catalog.index.value,[],[path]).length)||rawPaletteConsumers(store.config,previousRoles).length){error.value='This semantic role is referenced. Reassign its consumers before changing the role.';usageSource.value=source.id;return;}
 }
 error.value='';
 void store.applyProjectEdit({kind:'role',id:source.id,role});
}
async function setGlobalScale(scale: string) {
 const option = scaleOptions.find(item => item.value === scale);
 if (!option) return;
 changingScale.value = true;
 try {
  if (await store.applyProjectEdit({kind:'scale',scale:option.value})) error.value = '';
 } finally {
  changingScale.value = false;
 }
}
async function add(){
 let suffix=1;
 while(store.config.colors.sources.some(source=>source.name===`custom-${suffix}`||source.role===`Custom ${suffix}`))suffix++;
 const source:SourceColor={id:`custom-${Date.now()}`,name:`custom-${suffix}`,hex:'#8E4EC6',role:`Custom ${suffix}`};
 if(await store.applyProjectEdit({kind:'add',source})){
   selectedSource.value='';query.value='';openPalette(source.id);
 }
}
function remove(){const source=sourceById(removing.value);if(!source||usage(source).length)return;store.editTokens(()=>{store.config.colors.sources=store.config.colors.sources.filter(item=>item.id!==source.id);const recovery=store.config.colors.recovery;if(recovery&&!store.config.colors.sources.some(item=>colorPrimitiveName(item.name)===colorPrimitiveName(source.name))){recovery.palettes=recovery.palettes.filter(palette=>palette.name!==source.name);recovery.roles=recovery.roles.filter(role=>!role.sourceRef.startsWith(colorPrimitiveName(source.name)+'/'))}});if(selectedSource.value===source.id)selectedSource.value='';if(detailsSource.value===source.id)closePalette();removing.value=''}
function navigateToken(path:string){usageSource.value='';window.dispatchEvent(new CustomEvent('alma:token-navigate',{detail:{path}}))}
function onDragStart(id:string,event:DragEvent){if((event.target as HTMLElement).closest('input,button,[role=dialog]')){event.preventDefault();return}draggedSourceId.value=id;event.dataTransfer?.setData('text/plain',id)}function onDragOver(event:DragEvent){if(draggedSourceId.value)event.preventDefault()}function onDragEnd(){draggedSourceId.value=null}function onDrop(index:number,event:DragEvent){event.preventDefault();const from=store.config.colors.sources.findIndex(source=>source.id===draggedSourceId.value);onDragEnd();if(from<0||from===index)return;store.editTokens(()=>{const[source]=store.config.colors.sources.splice(from,1);store.config.colors.sources.splice(index,0,source)})}
function selectTone(sourceId:string,name:string){const token=store.generated.colors.find(token=>token.name===name);if(token)selectedSwatch.value={...token,sourceId}}
async function navigate(id:string) {
 editorSection.value='setup';
 closePalette();
 selectedSource.value=id==='all'?'':id;
 query.value='';
 await nextTick();
 paletteCards.value.find(card => card.dataset.paletteId === id)?.scrollIntoView({block:'nearest'});
}
function reveal(id:string) {
 const token=store.generated.colors.find(token=>token.name===id);
 if(!token)return navigate(id);
 const family=colorPrimitiveName(token.name.slice(0,token.name.lastIndexOf('/')));
 const matches=(source:SourceColor)=>colorPrimitiveName(source.name)===family;
 const source=visibleSources.value.find(matches)??store.config.colors.sources.find(matches);
 if(!source)return;
 editorSection.value='setup';
 if(!visibleSources.value.includes(source))query.value='';
 openPalette(source.id);
 selectedSwatch.value={...token,sourceId:source.id};
}
defineExpose({
 preview:computed(()=>({path:currentSwatch.value?.name,paths:visibleSources.value.flatMap(source=>tokens(source).map(token=>token.name)),entity:detailsSource.value||selectedSource.value,label:currentSwatch.value?.name})),
 navigation:computed(()=>[{id:'all',label:'All palettes'},...store.config.colors.sources.map(source=>({id:source.id,label:(isUnassignedColorRole(source.role)?'None':source.role)+' · '+source.name}))]),
 selection:computed(()=>selectedSource.value||'all'),
 navigate,
 reveal,
});
</script>


<style scoped lang="scss">
@use "../../../../../../packages/tokens/scss/prefix" as *;
@use "../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss" as *;
@use "../../../../../../packages/tokens/scss/foundation/metrics/roundness.scss" as *;
@use "../../../../../../packages/tokens/scss/foundation/metrics/stroke.scss" as *;
@use "../../../../../../packages/tokens/scss/foundation/metrics/icon.scss" as *;
@use "../../../../../../packages/tokens/scss/foundation/metrics/breakpoints.scss" as *;
@use "../components/token-editor/tokenEditorLayout" as layout;
@use "../components/workspace/typographyControls" as controls;

@include layout.styles;

.palette-manager.specialized-editor {
  padding: 0 $spacing-11;
  gap: 0;
}
.palette-layout {
  flex: 1;
  min-height: 0;
}
.palette-layout > .palette-toolbar {
  margin-bottom: 0;
}
.palette-search {
  width: calc(5 * var(--#{$prefix}-sizing-size-9) + $spacing-5);
  max-width: 100%;
}
.palette-content {
  padding-inline: $spacing-7 $spacing-9;
}
.palette-content :deep(.documentation-section-tabs) {
  padding-block: 0;
}
.palette-content :deep(.documentation-section-tabs .#{$prefix}-tabs__list) {
  padding-block: 0;
  height: var(--shell-height);
}
.palette-settings {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: $spacing-5;
  padding-block: $spacing-5;
  border-bottom: $stroke-2 solid var(--workspace-border);
}
.palette-grid-frame {
  margin-block: $spacing-9;
  padding: $spacing-3;
  border-radius: var(--#{$prefix}-sizing-radius-7);
  background: var(--workspace-hover);
}
.palette-grid {
  display: grid;
  --palette-card-min-width: calc(4 * var(--#{$prefix}-sizing-size-9) - var(--#{$prefix}-sizing-spacing-4));
  --palette-card-column-width: calc((100% - 3 * #{$spacing-5}) / 4);
  grid-template-columns: repeat(auto-fill, minmax(min(100%, max(var(--palette-card-min-width), var(--palette-card-column-width))), 1fr));
  gap: $spacing-5;
  padding: $spacing-4;
  border-radius: calc(var(--#{$prefix}-sizing-radius-7) - $spacing-3);
  background: var(--workspace-bg);
  min-width: 0;
}
.palette-card {
  display: grid;
  grid-template-rows: auto auto 1fr;
  min-width: 0;
}
.palette-card-fields {
  @include controls.compact-controls;
  display: grid;
  gap: $spacing-1;
  padding: $spacing-3 $spacing-5;
}
.palette-card-field {
  display: grid;
  grid-template-columns: $spacing-9 minmax(0, 1fr);
  align-items: center;
  gap: $spacing-4;
  min-height: $spacing-9;
  min-width: 0;
}
.palette-name {
  position: relative;
  min-width: 0;
  &:has(.palette-link) :deep(.#{$prefix}-select__trigger) {
    padding-inline-start: var(--#{$prefix}-sizing-size-6);
  }
  :deep(.#{$prefix}-select__trigger:focus-within) {
    outline: 1px solid var(--#{$prefix}-color-accessibility-focusring-border);
  }
}
.palette-link {
  display: flex;
  position: absolute;
  inset-inline-start: $spacing-4;
  top: 50%;
  transform: translateY(-50%);
  color: var(--workspace-muted);
  svg { width: 14px; height: 14px; }
}
.palette-card-fields :deep(.#{$prefix}-select__trigger) {
  border-radius: var(--#{$prefix}-sizing-radius-2);
}
.palette-seed-surface {
  position: relative;
  min-width: 0;
  --palette-delete-size: calc(var(--#{$prefix}-sizing-size-6) + #{$spacing-2});
}
.palette-card .palette-seed-button.#{$prefix}-button {
  --#{$prefix}-button-surface-height: calc(2 * var(--#{$prefix}-sizing-size-9) + $spacing-2);
  --#{$prefix}-button-surface-background: var(--seed-color);
  --#{$prefix}-button-surface-foreground: var(--seed-foreground);
  --#{$prefix}-button-surface-radius: var(--#{$prefix}-sizing-radius-3);
  height: calc(2 * var(--#{$prefix}-sizing-size-9) + $spacing-2);
  min-height: calc(2 * var(--#{$prefix}-sizing-size-9) + $spacing-2);
  border-end-start-radius: 0;
  border-end-end-radius: 0;
  color: var(--seed-foreground);
  background: var(--seed-color);
  box-shadow: none;
  display: flex;
  align-items: flex-start;
  justify-content: flex-start;
  padding: $spacing-3 $spacing-5;
  padding-inline-end: calc(var(--palette-delete-size) + $spacing-5 + $spacing-2);
  min-width: 0;
  width: 100%;
}
.palette-seed-button :deep(.#{$prefix}-button__label) {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: flex-start;
  gap: 0;
  min-width: 0;
  width: 100%;
  overflow-wrap: anywhere;
  text-align: start;
}
.palette-card .palette-delete-button.#{$prefix}-icon-button {
  position: absolute;
  inset-block-start: $spacing-3;
  inset-inline-end: $spacing-5;
  width: var(--palette-delete-size);
  min-width: var(--palette-delete-size);
  height: var(--palette-delete-size);
  min-height: var(--palette-delete-size);
  padding: 0;
  border-radius: var(--#{$prefix}-sizing-radius-full);
  background: transparent;
  color: var(--seed-foreground);
  box-shadow: none;
}
.palette-card .palette-delete-button:hover {
  background: color-mix(in srgb, var(--seed-foreground) calc(var(--#{$prefix}-opacity-alpha-12) * 100%), transparent);
}
.palette-delete-button :deep(svg) {
  width: $icon-size-md;
  height: $icon-size-md;
}
.palette-card-description.#{$prefix}-card {
  display: flex;
  align-items: flex-start;
  padding: $spacing-4 $spacing-5;
  min-block-size: calc($spacing-12 + $spacing-6);
  border: $stroke-2 solid var(--workspace-border);
  border-top: 0;
  border-radius: 0 0 var(--#{$prefix}-sizing-radius-3) var(--#{$prefix}-sizing-radius-3);
  background: var(--workspace-bg);
}
.palette-card-description p {
  margin: 0;
  overflow-wrap: anywhere;
}
.palette-grid .palette-add-card.#{$prefix}-button {
  --#{$prefix}-button-surface-height: 100%;
  height: 100%;
  min-height: calc(4 * var(--#{$prefix}-sizing-size-9) + $spacing-11);
  align-self: stretch;
  border-radius: var(--#{$prefix}-sizing-radius-3);
  border: 0;
  box-shadow: none;
  background: var(--workspace-hover);
  color: var(--workspace-text);
  padding: $spacing-5;
}
.palette-grid .palette-add-card:hover {
  background: var(--workspace-control);
}
.palette-add-card :deep(.#{$prefix}-button__label) {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: $spacing-4;
}
.palette-add-icon {
  width: $icon-size-md;
  height: $icon-size-md;
  flex: none;
}
.palette-detail-settings {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: $spacing-5;
}
.palette-detail-values {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: $spacing-3;
}
.palette-detail-values > .#{$prefix}-button,
.palette-swatch-inspector .#{$prefix}-button {
  width: auto;
}
.palette-swatch-inspector {
  position: static;
  display: grid;
  gap: $spacing-4;
  padding: $spacing-6;
  border: $stroke-2 solid var(--workspace-border);
  border-radius: $roundness-5;
  background: var(--workspace-panel);
}
.palette-swatch-inspector header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $spacing-4;
}
.palette-swatch-inspector i {
  display: block;
  min-height: $spacing-11;
  border-radius: $roundness-5;
}
@container editor (max-width: #{$breakpoint-md}) {
  .palette-manager.specialized-editor { padding-inline: $spacing-8; }
  .palette-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .palette-content { padding-inline: $spacing-4; }
}
@container editor (max-width: #{$breakpoint-sm}) {
  .palette-manager.specialized-editor { padding-inline: $spacing-6; }
  .palette-grid, .palette-settings, .palette-detail-settings { grid-template-columns: minmax(0, 1fr); }
}
</style>
