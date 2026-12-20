<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import Layout from './Layout.vue'
</script>

<template><Layout :class="`${dsPrefix}-container`" width-mode="container"><slot /></Layout></template>
