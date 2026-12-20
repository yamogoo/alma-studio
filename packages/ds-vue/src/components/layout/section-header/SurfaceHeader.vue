<script setup lang="ts">
import SectionHeader from './SectionHeader.vue'
defineProps<{title?:string;subtitle?:string}>()
</script>
<template><SectionHeader :title="title" :description="subtitle"><template v-for="(_,name) in $slots" #[name]="scope"><slot :name="name" v-bind="scope??{}"/></template></SectionHeader></template>
