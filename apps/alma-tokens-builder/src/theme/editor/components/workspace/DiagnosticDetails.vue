<template>
  <AccordionSection v-model:expanded="expanded" :title="title" size="sm" spacing="none" :content-padding="false">
    <div v-if="expanded">
      <Code :code="preview" language="json" title="JSON" :line-numbers="false" :copyable="false">
        <template #trailing-slot>
          <IconButton size="sm" intent="neutral" treatment="transparent" :label="status==='Copied'?'Copied':'Copy full details'" :title="status==='Copied'?'Copied':'Copy full details'" @click="copy">
            <CheckIcon v-if="status==='Copied'"/><CopyIcon v-else/>
          </IconButton>
        </template>
      </Code>
      <small role="status">{{status}}</small>
    </div>
  </AccordionSection>
</template>
<script setup lang="ts">
import {computed,ref} from 'vue';
import {AccordionSection,CheckIcon,Code,CopyIcon,IconButton} from '@alma-tokens/ds-vue';
import {diagnosticPreview} from '../../diagnosticPreview';
import {copyTokenText} from '../../tokenClipboard';
const props=withDefaults(defineProps<{details:unknown;title?:string}>(),{title:'Technical details'}),expanded=ref(false),status=ref('');
const preview=computed(()=>expanded.value?diagnosticPreview(props.details):'');
async function copy(){status.value='Preparing…';await new Promise(resolve=>setTimeout(resolve,0));try{status.value=await copyTokenText(JSON.stringify(props.details,null,2))?'Copied':'Clipboard unavailable'}catch{status.value='Details could not be copied'}}
</script>
