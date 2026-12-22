<script setup lang="ts">
import { AdjustLevelsIcon, Button, Menu } from '@alma-tokens/ds-vue';
import { originFilters, type OriginFilter } from './componentOrigin';

const filter = defineModel<OriginFilter>({ required: true });
const options = originFilters.map(value => ({ value, label: value }));
</script>

<template>
  <div class="origin-search">
    <slot />
    <Menu size="sm" label="Component type" :items="options" :selected-value="filter"
      @select="filter = $event.value as OriginFilter">
      <template #trigger>
        <Button size="sm" intent="action" :treatment="filter === 'All' ? 'transparent' : 'subtle'"
          aria-label="Filter by component type" :title="'Component type · ' + filter" :data-filter="filter">
          <AdjustLevelsIcon v-if="filter === 'All'" />
          <span v-else>{{ filter }}</span>
        </Button>
      </template>
    </Menu>
  </div>
</template>

<style scoped>
.origin-search { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 4px; align-items: center; min-width: 0; }
.origin-search > :first-child { min-width: 0; }
[data-filter] { padding: 0 5px; min-width: var(--shell-height); font: var(--shell-font); }
svg { width: 14px; height: 14px; }
</style>
