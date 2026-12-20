<template><AccordionSection v-model:expanded="expanded" :title="title" size="sm" spacing="none" :content-padding="false"><div v-if="expanded"><Code :code="preview" language="json" :line-numbers="false"/><Button size="sm" intent="action" treatment="transparent" @click="copy">Copy full details</Button><small role="status">{{status}}</small></div></AccordionSection></template>
<script setup lang="ts">
import {computed,ref} from 'vue';
import {AccordionSection,Button,Code} from '@alma-tokens/ds-vue';
import {diagnosticPreview} from '../../diagnostic-preview';
import {copyTokenText} from '../../token-clipboard';
const props=withDefaults(defineProps<{details:unknown;title?:string}>(),{title:'Technical details'}),expanded=ref(false),status=ref('');
const preview=computed(()=>expanded.value?diagnosticPreview(props.details):'');
async function copy(){status.value='Preparing…';await new Promise(resolve=>setTimeout(resolve,0));try{status.value=await copyTokenText(JSON.stringify(props.details,null,2))?'Copied':'Clipboard unavailable'}catch{status.value='Details could not be copied'}}
</script>
