<template><div class="token-filters"><SearchInput v-model="query" :placeholder="placeholder??'Search canonical path or name'" aria-label="Search tokens"/><Select v-model="filter" :items="options" aria-label="Filter tokens"/><slot/></div></template>
<script setup lang="ts">
import{computed}from 'vue';import{SearchInput,Select}from '@alma-tokens/ds-vue';import type{TokenFilter}from '../../token-authoring';const props=defineProps<{unreferencedSupported?:boolean;contrastSupported?:boolean;placeholder?:string;availableFilters?:TokenFilter[]}>();
const query=defineModel<string>('query',{default:''}),filter=defineModel<TokenFilter>('filter',{default:'all'});
const options=computed(()=>([{value:'all',label:'All'},{value:'modified',label:'Modified'},{value:'overridden',label:'Overridden'},{value:'invalid',label:'Invalid'},{value:'referenced',label:'Referenced'},...props.unreferencedSupported?[{value:'unreferenced',label:'Unreferenced'}]:[],...props.contrastSupported?[{value:'contrast',label:'Contrast failures'}]:[]]).filter(option=>!props.availableFilters||props.availableFilters.includes(option.value as TokenFilter)));
</script>
