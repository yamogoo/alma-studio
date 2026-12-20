<script setup lang="ts">import Swatch from './Swatch.vue';defineProps<{color:string;alpha?:number}>()</script>
<template><Swatch :hex="color" :alpha="alpha" size="sm"/></template>
