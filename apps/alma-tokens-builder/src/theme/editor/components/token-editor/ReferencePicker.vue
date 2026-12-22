<template><Teleport to="body"><WorkspaceDialog title="Choose reference" @close="$emit('close')"><div class="token-picker">
 <SearchInput ref="searchField" v-model="query" aria-label="Search references" placeholder="Search name or full path" aria-autocomplete="list" :aria-controls="listId" :aria-activedescendant="activeId" aria-expanded="true" @keydown="keys"/>
 <section v-if="isColor" class="token-picker__comparison" aria-label="Color comparison">
  <div class="token-picker__color-value"><Swatch v-if="currentSwatch" :hex="currentSwatch.hex" :alpha="currentSwatch.alpha" size="lg" aria-label="Current color"/><div><b>Current color<template v-if="mode"> · {{mode}}</template></b><code>{{colorCaption(currentValue)}}</code><small :title="modelValue" :aria-label="modelValue?'Current reference: '+modelValue:undefined">{{sharedSelection?modelValue:currentPalette?.path??modelValue}}</small></div></div>
  <div class="token-picker__color-value" aria-live="polite"><Swatch v-if="previewSwatch" :hex="previewSwatch.hex" :alpha="previewSwatch.alpha" size="lg" aria-label="Preview color"/><div><b>Preview</b><code>{{preview?colorCaption(preview.resolved):'Hover or focus a tone'}}</code><small v-if="preview" :title="preview.path">{{preview.path}}</small></div></div>
 </section>
 <section v-else-if="isDimension" class="token-picker__comparison token-picker__dimension-comparison" aria-label="Dimension comparison">
  <div><b>Current value<template v-if="mode"> · {{mode}}</template></b><strong>{{dimensionCaption(currentValue)}}</strong><code :title="modelValue">{{modelValue||'No reference selected'}}</code></div>
  <div aria-live="polite"><b>Preview</b><strong>{{preview?dimensionCaption(preview.resolved):'—'}}</strong><code :title="preview?.path">{{preview?.path??'Hover or focus a value to compare'}}</code></div>
 </section>
 <div class="token-picker__toolbar">
  <Button v-if="hasMeta" size="sm" intent="action" :treatment="prefix===metaFolder?'subtle':'transparent'" :aria-pressed="prefix===metaFolder" @click="openPalette(prefix===metaFolder?'':metaFolder)">Key Colors</Button>
  <Select v-if="isColor&&families.length" :model-value="!query.trim()&&families.includes(prefix)?prefix:''" :items="[{value:'',label:'All palettes'},...families.map(value=>({value,label:value}))]" aria-label="Color palette" @update:model-value="openPalette(String($event))"/><Select v-if="isDimension&&dimensionFamilies.length>1" :model-value="!query.trim()?prefix:''" :items="[{value:'',label:'All dimension families'},...dimensionFamilies.map(value=>({value,label:value}))]" aria-label="Dimension family" @update:model-value="openPalette(String($event))"/><Select v-if="!valueType&&typeOptions.length>2" v-model="type" :items="typeOptions" aria-label="Reference type"/><Button v-if="prefix&&prefix!==metaFolder&&(!isColor||!families.includes(prefix))" intent="action" treatment="transparent" size="sm" @click="openPalette('')">{{isDimension?'All dimensions':'All paths'}}</Button><Button v-if="!isDimension&&prefix&&prefix!==metaFolder&&!families.includes(prefix)" intent="action" treatment="transparent" size="sm" @click="prefix=prefix.split('/').slice(0,-1).join('/')">Up</Button></div>
 <code v-if="modelValue&&!isColor&&!isDimension" class="token-full-path token-picker__current-path" :title="modelValue">Current: {{modelValue}}</code>
 <div :id="listId" class="token-picker__results" role="listbox" aria-label="Reference candidates">
  <section v-for="group in dimensionGroups" :key="group.family" class="token-picker__dimension-family" :aria-label="group.family+' dimensions'">
   <header><b>{{group.family}}</b></header>
   <div class="token-picker__dimensions" role="group" :aria-label="group.family+' values'" @pointerleave="preview=undefined">
    <Button v-for="(entry,i) in group.items" :key="entry.path" :id="entryId(entry)" :data-reference-path="entry.path" type="button" size="sm" intent="action" treatment="transparent" class="token-picker__dimension" :class="{'is-current':entry.path===modelValue,'is-active':entry.key===keyboardEntries[active]?.key}" role="option" :aria-selected="entry.path===modelValue" :aria-label="entry.path+' · '+dimensionCaption(entry.resolved)+(entry.disabled?' · '+entry.reason:'')" :title="entry.reason??entry.path" :aria-disabled="entry.disabled" :tabindex="choiceTabIndex(group.items,i,modelValue)" @pointerenter="activate(entry)" @focus="activate(entry)" @keydown="toneKeys($event,group.items,i)" @click="choose(entry)">
     <b>{{dimensionCaption(entry.resolved)}}</b><span class="token-picker__dimension-name">{{entry.path.split('/').at(-1)}}</span><span class="token-picker__dimension-meter" aria-hidden="true"><span :style="{width:dimensionRatio(entry,group.items)+'%'}"/></span><span v-if="entry.path===modelValue" class="token-picker__current-mark" aria-hidden="true">✓</span>
    </Button>
   </div>
  </section>
  <section v-for="group in paletteGroups" :key="group.family" class="token-picker__palette" :aria-label="group.family+' tonal scale'" @pointerleave="preview=undefined">
   <header><b>{{group.family}}</b></header>
   <div class="token-picker__tones" role="group" :aria-label="group.family+' tones'">
    <Button v-for="(entry,i) in group.items" :key="entry.path" :id="entryId(entry)" :data-reference-path="entry.path" type="button" size="sm" intent="action" treatment="transparent" class="token-picker__tone" :class="{'is-current':entry.path===currentPalette?.path,'is-active':entry.key===keyboardEntries[active]?.key}" role="option" :aria-selected="entry.path===currentPalette?.path" :aria-label="entry.path+' · '+colorCaption(entry.resolved)+(entry.disabled?' · '+entry.reason:'')" :title="entry.path+' · '+colorCaption(entry.resolved)+(entry.disabled?' · '+entry.reason:'')" :aria-disabled="entry.disabled" :tabindex="choiceTabIndex(group.items,i,currentPalette?.path)" @pointerenter="preview=entry" @focus="preview=entry" @keydown="toneKeys($event,group.items,i)" @click="choose(entry)">
     <Swatch v-if="swatch(entry.resolved)" :hex="swatch(entry.resolved)!.hex" :alpha="swatch(entry.resolved)!.alpha" :interactive="false" size="lg"/><span v-else aria-label="Unresolved color">?</span><span>{{entry.palette?.step}}</span><span v-if="entry.path===currentPalette?.path" class="token-picker__current-mark" aria-hidden="true">✓</span>
    </Button>
   </div>
  </section>
  <div v-if="visible.length" class="token-picker__list">
   <ListItem v-for="entry in visible" :selected="entry.key===keyboardEntries[active]?.key" :interactive="true" clickable size="sm" layout="content" spacing-left="sm" spacing-right="sm" tabindex="0" @keydown.enter.prevent="choose(entry)" @keydown.space.prevent="choose(entry)" :id="entryId(entry)" :data-reference-path="entry.folder?undefined:entry.path" :key="entry.key" role="option" :aria-selected="!entry.folder&&entry.path===modelValue" :aria-disabled="entry.disabled" :class="{'is-active':entry.key===keyboardEntries[active]?.key}" @pointermove="activate(entry)" @focus="activate(entry)" @click="choose(entry)"><div class="token-picker__candidate"><Swatch v-if="entry.type==='color'&&swatch(entry.resolved)" :hex="swatch(entry.resolved)!.hex" :alpha="swatch(entry.resolved)!.alpha" size="sm"/><div><div class="token-picker__candidate-heading"><b>{{entry.folder?'Browse / ':entry.path===modelValue?'Selected · ':''}}{{entry.label}}</b><span v-if="!entry.folder">{{formatTokenValue(entry.resolved)}}</span></div><code v-if="entry.label!==entry.path" :title="entry.path">{{entry.path}}</code><small v-if="entry.disabled" class="token-picker__unavailable">{{entry.reason??'Unavailable'}}</small></div></div></ListItem>
  </div>
 </div>
 <p v-if="!keyboardEntries.length">No compatible targets in this location.</p>
 <Button v-if="allEntries.length>limit||dimensionTotal>limit" intent="action" treatment="subtle" @click="limit+=60">Show more references</Button>
 <p v-if="error" role="alert">{{error}}</p>
 <footer><Button v-if="sharedSelection&&revealKey" intent="action" treatment="subtle" @click="openDefinition">Open key color</Button><Button v-if="clearable" intent="action" treatment="subtle" @click="$emit('clear');$emit('close')">Clear selection</Button><Button v-if="resettable" intent="action" treatment="subtle" @click="$emit('reset');$emit('close')">Reset to inherited</Button><Button intent="action" treatment="transparent" @click="$emit('close')">Cancel</Button></footer>
 </div></WorkspaceDialog></Teleport></template>
<script setup lang="ts">
import {computed,ref,watch,useId,onMounted,inject,nextTick} from 'vue';
import {ListItem,Button,Select,SearchInput,Swatch} from '@alma-tokens/ds-vue';
import WorkspaceDialog from '../workspace/WorkspaceDialog.vue';
import {isMetaColor,metaColorRoot} from '../../metaColors';
import {browseReferences,colorSwatchValue,formatTokenValue,type ReferenceCandidate,type EditorTokenType} from '../../tokenAuthoring';
const props=defineProps<{candidates:readonly ReferenceCandidate[];modelValue?:string;resolved?:unknown;valueType?:EditorTokenType;mode?:string;paletteReference?:string;clearable?:boolean;resettable?:boolean;validate?:(path:string)=>string|undefined}>();
const revealKey=inject<(path:string)=>void>('revealKeyColor');
async function openDefinition(){
 const path=props.modelValue;
 if(!path || !revealKey)return;
 emit('close');
 await nextTick();
 revealKey(path);
}
const metaFolder=metaColorRoot.slice(0,-1);
const hasMeta=computed(()=>props.candidates.some(candidate=>isMetaColor(candidate.path)));
const sharedSelection=computed(()=>isMetaColor(props.modelValue??'')&&hasMeta.value);
const currentCandidate=computed(()=>props.candidates.find(c=>c.path===props.modelValue)),currentPalette=computed(()=>props.candidates.find(c=>c.palette&&c.path===(props.paletteReference??props.modelValue)));
const dimensionFamily=(candidate:ReferenceCandidate)=>candidate.path.slice(0,candidate.path.lastIndexOf('/'));
const isDimension=computed(()=>props.valueType==='dimension'||currentCandidate.value?.type==='dimension');
const dimensionFamilies=computed(()=>[...new Set(props.candidates.filter(c=>c.type==='dimension').map(dimensionFamily))]);
const initialDimensionFamily=()=>currentCandidate.value?.type==='dimension'?dimensionFamily(currentCandidate.value):dimensionFamilies.value.length===1?dimensionFamilies.value[0]:'';
const emit=defineEmits<{select:[path:string];close:[];clear:[];reset:[]}>(),query=ref(''),prefix=ref(sharedSelection.value?metaFolder:currentPalette.value?.palette?.family??(isDimension.value?initialDimensionFamily():'')),type=ref(props.valueType??'all'),limit=ref(60),active=ref(0),error=ref(''),listId=useId(),searchField=ref<{$el?:HTMLElement}>();
type Entry=ReferenceCandidate&{key:string;label:string;folder:boolean;disabled:boolean};
const preview=ref<Entry>(),swatch=colorSwatchValue,currentValue=computed(()=>props.resolved??currentCandidate.value?.resolved),currentSwatch=computed(()=>swatch(currentValue.value)),previewSwatch=computed(()=>swatch(preview.value?.resolved));
const isColor=computed(()=>props.valueType==='color'||!!currentSwatch.value||currentCandidate.value?.type==='color');
const families=computed(()=>[...new Set(props.candidates.filter(c=>c.palette&&c.type==='color').map(c=>c.palette!.family))]);
const typeOptions=computed(()=>[{value:'all',label:'All types'},...[...new Set(props.candidates.map(c=>c.type))].map(value=>({value,label:value}))]);
const browse=computed(()=>browseReferences(props.candidates,query.value,query.value.trim()?'':prefix.value,type.value));
const toEntry=(candidate:ReferenceCandidate):Entry=>({...candidate,key:candidate.path,label:candidate.label??candidate.path.split('/').at(-1)!,folder:false,disabled:candidate.compatible===false});
const dimensionEntries=computed(()=>{
 if(!isDimension.value||!['all','dimension'].includes(type.value))return [];
 const terms=query.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
 return props.candidates.filter(candidate=>candidate.type==='dimension'&&(query.value.trim()||!prefix.value||dimensionFamily(candidate)===prefix.value)&&terms.every(term=>`${candidate.path} ${candidate.label??''} ${dimensionCaption(candidate.resolved)}`.toLowerCase().includes(term))).map(toEntry);
});
const dimensionTotal=computed(()=>dimensionEntries.value.length);
const dimensionGroups=computed(()=>{
 const groups=new Map<string,Entry[]>();
 for(const entry of dimensionEntries.value.slice(0,limit.value)){const family=dimensionFamily(entry),items=groups.get(family)??[];items.push(entry);groups.set(family,items);}
 return [...groups].map(([family,items])=>({family,items:items.sort((a,b)=>typeof a.resolved==='number'&&typeof b.resolved==='number'?a.resolved-b.resolved||a.path.localeCompare(b.path,undefined,{numeric:true}):a.path.localeCompare(b.path,undefined,{numeric:true}))}));
});
const paletteGroups=computed(()=>{
 const groups=new Map<string,Entry[]>(),terms=query.value.toLowerCase().trim().split(/\s+/).filter(Boolean),base=!query.value.trim()&&prefix.value?prefix.value+'/':'';
 for(const candidate of props.candidates){if(!candidate.palette||candidate.type!=='color'||!['all','color'].includes(type.value)||!candidate.path.startsWith(base)||!terms.every(t=>`${candidate.path} ${candidate.label??''}`.toLowerCase().includes(t)))continue;const items=groups.get(candidate.palette.family)??[];items.push(toEntry(candidate));groups.set(candidate.palette.family,items);}
 return [...groups].map(([family,items])=>({family,items:items.sort((a,b)=>a.palette!.step-b.palette!.step||a.path.localeCompare(b.path))}));
});
const allEntries=computed<Entry[]>(()=>isDimension.value?[]:[...browse.value.folders.filter(path=>!families.value.includes(path)).map(path=>({key:'folder:'+path,path,label:path.split('/').at(-1)!,folder:true,disabled:false,type:'branch' as const})),...browse.value.items.filter(c=>!c.palette).map(toEntry)]);
const visible=computed(()=>allEntries.value.slice(0,limit.value)),keyboardEntries=computed(()=>[...dimensionGroups.value.flatMap(group=>group.items),...paletteGroups.value.flatMap(group=>group.items),...visible.value]),entryId=(entry:Entry)=>listId+'-'+encodeURIComponent(entry.key),activeId=computed(()=>keyboardEntries.value[active.value]?entryId(keyboardEntries.value[active.value]):undefined);
onMounted(()=>{searchField.value?.$el?.querySelector('input')?.setAttribute('role','combobox');const index=keyboardEntries.value.findIndex(entry=>entry.path===(currentPalette.value?.path??props.modelValue));if(index>=0)active.value=index;});
watch([query,prefix,type],()=>{active.value=0;limit.value=60;error.value='';preview.value=undefined;});
function colorCaption(value:unknown){const color=swatch(value);return color?color.hex+(color.alpha===1?'':` · ${Number((color.alpha*100).toFixed(2))}%`):formatTokenValue(value);}
function dimensionCaption(value:unknown){return formatTokenValue(value,typeof value==='number'?'px':'');}
function dimensionRatio(entry:Entry,items:Entry[]){if(typeof entry.resolved!=='number'||!Number.isFinite(entry.resolved)||entry.resolved<0)return 0;const max=Math.max(0,...items.flatMap(item=>typeof item.resolved==='number'&&Number.isFinite(item.resolved)?[item.resolved]:[]));return max?entry.resolved/max*100:0;}
function openPalette(path:string){prefix.value=path;query.value='';limit.value=60;}
function activate(entry:Entry){active.value=keyboardEntries.value.findIndex(item=>item.key===entry.key);preview.value=entry.folder?undefined:entry;}
function choose(entry:Entry){if(entry.folder){openPalette(entry.path);return}if(entry.disabled){error.value=entry.reason??'This target is unavailable.';return;}const reason=props.validate?.(entry.path);if(reason){error.value=reason;return}emit('select',entry.path);emit('close');}
function choiceTabIndex(items:Entry[],i:number,current?:string){const selected=items.findIndex(entry=>entry.path===current);return i===(selected>=0?selected:0)?0:-1;}
function toneKeys(event:KeyboardEvent,items:Entry[],i:number){if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;event.preventDefault();const index=event.key==='Home'?0:event.key==='End'?items.length-1:Math.max(0,Math.min(items.length-1,i+(event.key==='ArrowRight'?1:-1)));const entry=items[index];activate(entry);document.getElementById(entryId(entry))?.focus();}
function keys(event:KeyboardEvent){if(!['ArrowDown','ArrowUp','Home','End','Enter'].includes(event.key))return;event.preventDefault();if(event.key==='Enter'){const entry=keyboardEntries.value[active.value];if(entry)choose(entry);return}active.value=event.key==='Home'?0:event.key==='End'?Math.max(0,keyboardEntries.value.length-1):Math.max(0,Math.min(keyboardEntries.value.length-1,active.value+(event.key==='ArrowDown'?1:-1)));const entry=keyboardEntries.value[active.value];if(entry){preview.value=entry.folder?undefined:entry;document.getElementById(entryId(entry))?.scrollIntoView?.({block:'nearest'});}}
</script>
<style scoped lang="scss">
@use "../../../../../../../packages/tokens/scss/typography";
@use "../../../../../../../packages/tokens/scss/prefix" as *;

@use '../../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss' as *;
.token-picker__dimension-comparison>div {display:grid;align-content:start;gap:$spacing-4;min-width:0;}
.token-picker__dimension-comparison strong {color:var(--workspace-text);font-variant-numeric:tabular-nums;}
.token-picker__dimension-comparison code {@include typography.code(sm);overflow:hidden;white-space:nowrap;text-overflow:ellipsis;}
.token-picker__dimension-family {display:grid;gap:$spacing-4;padding-block:$spacing-4;min-width:0;}
.token-picker__dimension-family>header {display:flex;justify-content:space-between;gap:$spacing-5;}
.token-picker__dimension-family small {color:var(--workspace-muted);}
.token-picker__dimensions {display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:$spacing-4;}
.token-picker__dimension.#{$prefix}-button {position:relative;height:auto;min-width:0;padding:$spacing-5;border:1px solid var(--workspace-border);text-align:start;}
.token-picker__dimension :deep(.#{$prefix}-button__label) {display:grid;gap:$spacing-4;min-width:0;width:100%;}
.token-picker__dimension b {font-variant-numeric:tabular-nums;}
.token-picker__dimension-name {color:var(--workspace-muted);font-size:inherit;overflow-wrap:anywhere;}
.token-picker__dimension-meter {display:block;height:$spacing-3;background:var(--workspace-border);overflow:hidden;}
.token-picker__dimension-meter>span {display:block;height:100%;background:var(--workspace-muted);}
.token-picker__dimension.is-current {outline:2px solid var(--#{$prefix}-color-surface-accent-solid-low-default-bg);outline-offset:-2px;}
.token-picker__dimension.is-active {background:var(--workspace-panel);}
.token-picker__dimension[aria-disabled=true] {opacity:.5;}

.token-picker {gap:$spacing-5;}
.token-picker__comparison {padding:$spacing-5;align-items:center;background:var(--workspace-panel);border:0;}
.token-picker__comparison b {font-size:11px;font-weight:400;color:var(--workspace-muted);}
.token-picker__comparison .token-picker__color-value code { @include typography.code; font-variant-numeric:tabular-nums; }
.token-picker__dimension-comparison strong {font-size:14px;font-weight:600;font-variant-numeric:tabular-nums;}
.token-picker__color-value small {overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:11px;color:var(--workspace-muted);}
.token-picker__toolbar {align-items:center;gap:$spacing-4;}
.token-picker__candidate {width:100%;}
.token-picker__candidate>div {flex:1;}
.token-picker__candidate-heading {display:flex;align-items:center;justify-content:space-between;gap:$spacing-5;min-width:0;}
.token-picker__candidate-heading b {font-size:12px;font-weight:500;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;}
.token-picker__candidate-heading>span {font-size:11px;color:var(--workspace-muted);font-variant-numeric:tabular-nums;flex-shrink:0;}
.token-picker__candidate code {color:var(--workspace-muted); @include typography.code(sm);}
.token-picker__candidate .token-picker__unavailable {color:var(--#{$prefix}-color-text-error-fg);}
.token-picker footer {justify-content:flex-end;border-top:1px solid var(--workspace-border);padding-top:$spacing-5;}
.token-picker__dimension.#{$prefix}-button {padding:$spacing-4;}
</style>
