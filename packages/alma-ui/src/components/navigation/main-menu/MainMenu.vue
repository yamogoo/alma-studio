<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
</script>

<template><ark.nav :class="`${dsPrefix}-main-menu`"><slot/></ark.nav></template>
