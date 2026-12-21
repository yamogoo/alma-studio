<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue';
import { ArrowBackIcon, ArrowForward, Button, CodeBlock, SearchIcon, Input, Select, Tabs, Text } from '@alma-tokens/ds-vue';
import componentSources from 'virtual:alma-component-source';
import { catalogEntries } from '../../workbench/catalog/entries';
import type { PreviewSelection } from './types';

const props=defineProps<{selection?:PreviewSelection}>();
const group=ref('component'),filePath=ref(''),source=ref(''),loading=ref(false),failed=ref(false),retry=ref(0);
const query=ref(''),page=ref(0),matchIndex=ref(0),pageSize=300;
const entry=computed(()=>catalogEntries.find(component=>component.id===props.selection?.entity));
const sources=computed(()=>entry.value?componentSources[entry.value.name]??[]:[]);
const tabs=computed(()=>[
 {value:'component',label:'Component'},
 {value:'styles',label:'Styles'},
 {value:'related',label:'Related'},
].filter(tab=>sources.value.some(file=>file.kind===tab.value)));
const files=computed(()=>sources.value.filter(file=>file.kind===group.value));
const selected=computed(()=>files.value.find(file=>file.path===filePath.value)??files.value[0]);
const fileOptions=computed(()=>files.value.map(file=>({value:file.path,label:file.label})));
const panelId=`${useId()}-component-source`,tabIds={trigger:(value:string)=>`${panelId}-${value}`};

watch(sources,()=>{
 if(!tabs.value.some(tab=>tab.value===group.value))group.value='component';
 filePath.value='';
},{immediate:true});
watch(group,()=>{filePath.value='';});
watch([selected,retry],async([file],_,onCleanup)=>{
 source.value='';query.value='';page.value=0;failed.value=false;loading.value=!!file;
 if(!file)return;
 let active=true;onCleanup(()=>{active=false;});
 try{const value=await file.load();if(active)source.value=value;}
 catch{if(active)failed.value=true;}
 finally{if(active)loading.value=false;}
},{immediate:true});

const lines=computed(()=>source.value.split(/\r\n|\r|\n/));
const pageCount=computed(()=>Math.max(1,Math.ceil(lines.value.length/pageSize)));
const startLine=computed(()=>page.value*pageSize+1);
const endLine=computed(()=>Math.min(lines.value.length,(page.value+1)*pageSize));
const visibleCode=computed(()=>pageCount.value===1?source.value:lines.value.slice(startLine.value-1,endLine.value).join('\n'));
const matches=computed(()=>{
 const needle=query.value.trim().toLowerCase();
 return needle?lines.value.flatMap((line,index)=>line.toLowerCase().includes(needle)?[index]:[]):[];
});
function showMatch(index:number){
 if(!matches.value.length)return;
 matchIndex.value=Math.max(0,Math.min(matches.value.length-1,index));
 page.value=Math.floor(matches.value[matchIndex.value]!/pageSize);
}
watch(query,()=>{matchIndex.value=0;showMatch(0);});
</script>

<template>
 <section class="component-source-panel" :aria-label="`${entry?.label??'Component'} source`">
  <Tabs v-if="tabs.length" v-model="group" :items="tabs" label="Component source files" size="md" list-only :panel-id="panelId" :ids="tabIds" class="component-source-tabs"/>
  <div :id="panelId" :aria-labelledby="tabIds.trigger(group)" role="tabpanel" class="component-source-content">
   <Select v-if="files.length>1" :model-value="selected?.path??''" :items="fileOptions" label="Source file" @update:model-value="filePath=$event"/>
   <Text v-if="loading" role="status" variant="body-sm" color="secondary">Loading source…</Text>
   <div v-else-if="failed" role="alert" class="component-source-error"><Text variant="body-sm" color="error">Could not load source.</Text><Button size="sm" intent="neutral" treatment="subtle" @click="retry++">Retry</Button></div>
   <template v-else-if="selected">
    <div v-if="pageCount>1" class="component-source-tools">
     <Input v-model="query" size="sm" type="search" intent="plain" placeholder="Find in file" aria-label="Find in source"><template #leading-slot><SearchIcon/></template></Input>
     <div v-if="query.trim()" class="component-source-pagination">
      <Text variant="caption-md" color="secondary">{{matches.length?`${matchIndex+1} / ${matches.length} matches`:'No matches'}}</Text>
      <Button size="sm" intent="neutral" treatment="transparent" :disabled="matchIndex===0||!matches.length" aria-label="Previous match" @click="showMatch(matchIndex-1)"><ArrowBackIcon/></Button>
      <Button size="sm" intent="neutral" treatment="transparent" :disabled="matchIndex>=matches.length-1" aria-label="Next match" @click="showMatch(matchIndex+1)"><ArrowForward/></Button>
     </div>
     <div class="component-source-pagination">
      <Text variant="caption-md" color="secondary">{{startLine}}–{{endLine}} / {{lines.length}} lines</Text>
      <Button size="sm" intent="neutral" treatment="transparent" :disabled="page===0" aria-label="Previous source page" @click="page--"><ArrowBackIcon/></Button>
      <Button size="sm" intent="neutral" treatment="transparent" :disabled="page>=pageCount-1" aria-label="Next source page" @click="page++"><ArrowForward/></Button>
     </div>
    </div>
    <CodeBlock :key="`${selected.path}:${page}`" class="component-source-code" :code="visibleCode" :copy-code="source" :language="selected.language" :title="selected.path" :start-line="startLine" copy-label="Copy source"/>
   </template>
   <Text v-else color="secondary" variant="body-sm">Select a component to inspect its source.</Text>
  </div>
 </section>
</template>

<style scoped lang="scss">
@use '../../../../../../../packages/tokens/scss/prefix' as *;
@use '../../../../../../../packages/tokens/scss/foundation/metrics/spacing.scss' as *;
@use '../token-editor/tokenEditorLayout' as layout;
.component-source-panel,.component-source-content { display:flex; flex-direction:column; flex:1; min-width:0; min-height:0; gap:$spacing-5; }
.component-source-panel { padding:$spacing-5; background:var(--workspace-bg); }
.component-source-tabs { @include layout.section-tabs; flex:none; }
.component-source-content > :not(.component-source-code) { flex:none; }
.component-source-code { display:flex; flex-direction:column; flex:1; min-height:0; min-width:0; }
.component-source-code :deep(.#{$prefix}-code) { flex:1; min-height:0; }
.component-source-code :deep(figcaption) { align-items:flex-start; gap:$spacing-3; overflow-wrap:anywhere; }
.component-source-code :deep(figcaption button) { flex:none; }
.component-source-tools { display:grid; gap:$spacing-3; }
.component-source-pagination,.component-source-error { display:flex; align-items:center; gap:$spacing-2; }
.component-source-pagination > :first-child { margin-inline-end:auto; }
</style>
