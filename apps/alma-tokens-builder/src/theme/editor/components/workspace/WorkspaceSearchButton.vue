<template>
  <SearchInput size="sm" class="workspace-search-trigger" trigger shortcut="⌘K" aria-label="Search tokens and editors" aria-haspopup="dialog" aria-keyshortcuts="Meta+K Control+K" @click="$emit('search')">
    <template v-if="$slots['leading-slot']" #leading-slot><slot name="leading-slot" /></template>
  </SearchInput>
</template>
<script setup lang="ts">
import { SearchInput } from '@alma-tokens/ds-vue';
defineEmits<{ search: [] }>();
</script>
