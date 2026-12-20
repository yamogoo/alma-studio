<script setup lang="ts">
import PaletteSwatch from './PaletteSwatch.vue'
defineProps<{ color: string; name: string; size?: 'md' }>()
</script>

<template><PaletteSwatch :color="color" :name="name" /></template>
