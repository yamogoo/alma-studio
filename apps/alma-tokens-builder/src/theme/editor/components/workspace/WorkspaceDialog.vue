<script setup lang="ts">
import { Dialog } from '@alma-tokens/ds-vue'
defineProps<{title:string}>()
const emit=defineEmits<{close:[]}>()
</script>
<template><Dialog :open="true" :title="title" content-class="workspace-dialog workspace-modal" @update:open="!$event && emit('close')"><slot/></Dialog></template>
