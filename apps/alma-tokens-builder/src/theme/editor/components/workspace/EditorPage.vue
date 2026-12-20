<template><main class="editor-page"><EditorHeader :title="title" :context="context" @home="$emit('home')"><slot name="toolbar"/></EditorHeader><slot name="navigation"/><div ref="content" class="editor-content" tabindex="-1" :aria-label="`${title} editor`"><slot/></div></main></template>
<script setup lang="ts">
import{ref}from 'vue';import EditorHeader from './EditorHeader.vue';
defineProps<{title:string;context?:string}>();defineEmits<{home:[]}>();const content=ref<HTMLElement>();defineExpose({content});
</script>
