<template>
  <Button class="workspace-search-trigger" intent="action" treatment="transparent" size="sm" aria-label="Search tokens and editors" @click="$emit('search')">
    <template #leading-slot><img :src="searchIcon" alt="" class="workspace-navigation-asset"/></template>
    <span>Search</span><kbd>⌘K</kbd>
  </Button>
</template>
<script setup lang="ts">
import {Button} from '@alma-tokens/ds-vue';
import searchIcon from '../../../../assets/navigation/workspaceSearch.svg';
defineEmits<{search:[]}>();
</script>
