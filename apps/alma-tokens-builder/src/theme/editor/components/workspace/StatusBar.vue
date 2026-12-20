<template><Section as="footer" layout="content" class="workspace-status" role="status" aria-live="polite"><span :title="message">{{message}}</span><div><slot/></div></Section></template>
<script setup lang="ts">import{Section}from '@alma-tokens/ds-vue';defineProps<{message:string}>();</script>
