<template><Select v-model="value" :items="options" :aria-label="label" :disabled="readonly"/></template>
<script setup lang="ts">import{Select,type SelectOption}from '@alma-tokens/ds-vue';defineProps<{options:SelectOption[];label:string;readonly?:boolean}>();const value=defineModel<string>({required:true});</script>
