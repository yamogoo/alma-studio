<template><section class="workspace-diagnostics"><TextInput v-model="query" aria-label="Search diagnostics" placeholder="Token or explanation"/><p>{{items.filter(item=>item.severity==='error').length}} errors · {{items.filter(item=>item.severity==='warning').length}} warnings</p><ContrastRepair v-if="contrast.some(item=>item.status==='fail')"/><article v-for="item in filtered.slice(0,limit)" :key="item.id" class="workspace-diagnostic"><header><b>{{item.severity}} · {{item.category}}</b><Button v-if="canNavigate(item)" size="sm" intent="action" treatment="transparent" @click="$emit('navigate',item)">{{item.path}}</Button></header><p>{{item.message}}</p><DiagnosticDetails v-if="item.details" :details="item.details"/></article><Button v-if="filtered.length>limit" size="sm" intent="action" treatment="transparent" @click="limit+=100">Show more diagnostics</Button><p v-if="!filtered.length">No diagnostics match.</p></section></template>
<script setup lang="ts">
import {computed,ref} from 'vue';
import {Button,TextInput} from '@alma-tokens/ds-vue';
import ContrastRepair from '../token-editor/ContrastRepair.vue';
import DiagnosticDetails from './DiagnosticDetails.vue';
import type {WorkspaceDiagnostic} from '../../workspace-diagnostics';
import type {ContrastResult} from '../../contrast';
const props=defineProps<{items:WorkspaceDiagnostic[];contrast:ContrastResult[];canNavigate:(item:WorkspaceDiagnostic)=>boolean}>();
defineEmits<{navigate:[item:WorkspaceDiagnostic]}>();
const query=ref(''),limit=ref(100),filtered=computed(()=>props.items.filter(item=>`${item.path} ${item.message}`.toLowerCase().includes(query.value.toLowerCase())));
</script>
