<template><Select v-model="value" :items="options" :aria-label="label" :disabled="readonly"/></template>
<script setup lang="ts">import{Select}from '@alma-tokens/ds-vue';defineProps<{options:{value:string;label:string}[];label:string;readonly?:boolean}>();const value=defineModel<string>({required:true});</script>
