<script setup lang="ts">
import { ark } from '@ark-ui/vue/factory'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
</script>

<template><ark.div :class="`${dsPrefix}-list`"><slot /></ark.div></template>
