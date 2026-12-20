<template>
 <span class="tb-axis-action" @click.stop>
  <Button class="compact-axis-action" size="sm" intent="action" treatment="transparent" aria-label="Link branch" :title="`Link branch: ${targetPath}`" @click="open=!open">↗</Button>
  <Teleport v-if="open" to="body"><WorkspaceDialog title="Link branch" @close="open=false"><div class="token-branch-editor">
   <Text>{{store.displayPath(targetPath)}} + compatible descendants</Text>
   <ReferenceTokenCell v-model="source" type="branch" :candidates="branchCandidates" label="Choose source branch" :validate="validateSource"/>
   <LabeledCheckbox v-model="replaceOverrides" label="Replace explicit overrides"/>
   <section><AccordionSection :title="'Map different keys'" size="sm" spacing="none" :content-padding="false"><TextInput v-model="mappingText" placeholder="sm=compact, md=default, lg=comfortable" aria-label="Explicit descendant key mapping"/></AccordionSection></section>
   <Text as="div" variant="body-sm" v-if="mappingError||plan?.error" color="warning">{{mappingError||plan?.error}}</Text>
   <template v-else-if="plan">
    <Text>{{plan.changes.length}} tokens will change · {{plan.unchanged.length}} unchanged · {{plan.preserved.length}} with preserved overrides · {{plan.unmatched.length}} unmatched</Text>
    <section v-if="plan.unmatched.length"><AccordionSection :title="'Unmatched paths'" size="sm" spacing="none" :content-padding="false"><div v-for="path in plan.unmatched" :key="path">{{store.displayPath(path)}}</div></AccordionSection></section>
   </template>
   <Button intent="action" treatment="solid" :disabled="!plan?.changes.length||!!plan.error||!!mappingError" @click="apply">Apply branch reference</Button>
  </div></WorkspaceDialog></Teleport>
 </span>
</template>
<script setup lang="ts">
import {AccordionSection,Button,LabeledCheckbox,Text,TextInput} from '@alma-tokens/ds-vue';
import {computed,ref} from 'vue';
import {useTokenAuthoring} from '../use-token-authoring';
import ReferenceTokenCell from './token-editor/ReferenceTokenCell.vue';
import WorkspaceDialog from './workspace/WorkspaceDialog.vue';

import {useThemeBuilderStore} from '../store';
import {indexReferenceBranches,previewAxisReference} from '../axis-tree';
import {referenceLeaves} from '../axis-relink';
const props=defineProps<{targetPath:string}>(),store=useThemeBuilderStore(),open=ref(false),source=ref(''),replaceOverrides=ref(false),mappingText=ref(''),catalog=useTokenAuthoring();
const mappings=computed(()=>Object.fromEntries(mappingText.value.split(',').map(item=>item.trim()).filter(Boolean).map(item=>item.split('=').map(key=>key.trim()))));
const mappingError=computed(()=>mappingText.value.split(',').filter(item=>item.trim()).some(item=>item.split('=').length!==2||item.split('=').some(key=>!key.trim()))?'Use targetKey=sourceKey pairs.':'');
const leaves=computed(()=>open.value?referenceLeaves(store.config,store.generated.canonicalTheme,store.generated.components):[]);
const branchIndex=computed(()=>indexReferenceBranches(leaves.value));
const sources=computed(()=>[...branchIndex.value.keys()].filter(path=>{const plan=previewAxisReference(leaves.value,props.targetPath,path,replaceOverrides.value,mappings.value,false,branchIndex.value);return !plan.error&&(plan.changes.length+plan.preserved.length+plan.unchanged.length)>0}).map(path=>({value:path,label:store.displayPath(path)})));
const branchCandidates=()=>sources.value.map(option=>({path:option.value,label:option.label,type:'branch' as const,compatible:true}));
const validateSource=(path:string)=>{const candidate=previewAxisReference(leaves.value,props.targetPath,path,replaceOverrides.value,mappings.value,true,branchIndex.value);return candidate.error??candidate.changes.flatMap(change=>Object.entries(change.references).map(([mode,source])=>catalog.problem(change.target,source,mode.replace('density:','')))).find(Boolean)};
const plan=computed(()=>source.value?previewAxisReference(leaves.value,props.targetPath,source.value,replaceOverrides.value,mappings.value,true,branchIndex.value):undefined);
function apply(){if(mappingError.value||validateSource(source.value))return;const result=store.relinkBranch(props.targetPath,source.value,replaceOverrides.value,mappings.value);if(!result.error)open.value=false}
</script>
<style scoped lang="scss">
@use "../../../../../../packages/tokens/scss/prefix" as *;

.tb-axis-action{position:relative;display:inline-block}.tb-axis-action__editor{display:grid;gap:8px;position:absolute;z-index:20;right:0;top:100%;width:420px;max-width:80vw;padding:12px;background:var(--#{$prefix}-color-canvas-bg);border:1px solid var(--#{$prefix}-color-separator-default-border);border-radius:8px;box-shadow:0 4px 20px #0002;white-space:normal}
</style>
