<template><main class="editor-page"><EditorHeader v-if="!hideHeader" :title="title" :context="context" :trail="trail" @home="$emit('home')"><slot name="toolbar"/></EditorHeader><slot name="navigation"/><div ref="content" class="editor-content" tabindex="-1" :aria-label="`${title} editor`"><slot/></div></main></template>
<script setup lang="ts">
import{ref}from 'vue';import EditorHeader from './EditorHeader.vue';
import type {BreadcrumbMenu} from './types';
defineProps<{title:string;trail?:BreadcrumbMenu[];context?:string;hideHeader?:boolean}>();defineEmits<{home:[]}>();const content=ref<HTMLElement>();defineExpose({content});
</script>
