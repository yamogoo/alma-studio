<template><LabeledCheckbox v-model="value" :label="label" :disabled="readonly"/></template>
<script setup lang="ts">import{LabeledCheckbox}from '@alma-tokens/ds-vue';defineProps<{label:string;readonly?:boolean}>();const value=defineModel<boolean>({required:true});</script>
