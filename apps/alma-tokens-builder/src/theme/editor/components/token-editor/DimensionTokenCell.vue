<template><NumericTokenCell v-model="value" :unit="unit??'px'" :min="min" :max="max"/></template>
<script setup lang="ts">import NumericTokenCell from './NumericTokenCell.vue';defineProps<{unit?:string;min?:number;max?:number}>();const value=defineModel<number|string>({required:true});</script>
