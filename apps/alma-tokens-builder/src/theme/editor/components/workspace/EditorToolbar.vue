<template><Inline class="editor-toolbar" layout="content" width-mode="content" gap="sm" align="center" justify="end" role="toolbar" :aria-label="label"><slot/></Inline></template>
<script setup lang="ts">import{Inline}from '@alma-tokens/ds-vue';defineProps<{label:string}>();</script>
