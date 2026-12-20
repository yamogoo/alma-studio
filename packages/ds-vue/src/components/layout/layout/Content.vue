<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import Layout from './Layout.vue'
</script>

<template><Layout :class="`${dsPrefix}-content`" width-mode="content"><slot /></Layout></template>
