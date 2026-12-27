<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
</script>

<template><ark.div role="list" :class="`${dsPrefix}-list`"><slot /></ark.div></template>
