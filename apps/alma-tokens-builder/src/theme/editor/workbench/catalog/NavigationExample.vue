<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/ds-vue'

import { ref } from 'vue';
import {
  Breadcrumb, Button, Carousel, Command, HistoryPanel, MainMenu, MainMenuItem, Menubar, NavigationMenu,
  Pagination, Tab, Tabs, Text, type MenuItem,
} from '@alma-tokens/ds-vue';
import type { ComponentName } from './entries';

defineProps<{ name: ComponentName }>();

const items = [
  { value: 'overview', label: 'Overview' },
  { value: 'settings', label: 'Settings' },
];
const commands: MenuItem[] = [
  { value: 'edit', label: 'Edit title' },
  { value: 'duplicate', label: 'Duplicate' },
  { value: 'archive', label: 'Archive' },
];
const trail = [{ label: 'Workspace', href: '#workspace' }, { label: 'Collections' }];
const groups = [{ id: 'collection', label: 'Collection', items: commands }, { id: 'view', label: 'View', items }];
const navigation = [{ value: 'workspace', label: 'Workspace', links: items.map(item => ({ label: item.label, href: '#' + item.value })) }];
const slides = [{ name: 'Iris', color: '#6854c5' }, { name: 'Plum', color: '#a254a8' }, { name: 'Rose', color: '#d16c90' }];
const selected = ref('overview');
const page = ref(1);
const edits = ref(1);
const result = ref('');
</script>

<template>
  <Breadcrumb v-if="name === 'Breadcrumb'" :items="trail" />
  <template v-else-if="name === 'Carousel'">
    <Carousel v-model="page" label="Accent palettes" :style="`--${dsPrefix}-carousel-slide-size: 72%`">
      <li v-for="slide in slides" :key="slide.name" class="example-panel example-stack">
        <div class="example-color" :style="{ background: slide.color }"></div>{{ slide.name }}
      </li>
      <template #controls="{ page: activePage, pageCount, scrollTo }">
        <Pagination :model-value="activePage" :count="pageCount" label="Palette pages" @update:model-value="scrollTo" />
      </template>
    </Carousel>
  </template>
  <Command v-else-if="name === 'Command'" title="Command palette" :items="commands" @select="result = $event.label">
    <template #trigger><Button size="md">Find a command</Button></template>
  </Command>
  <template v-else-if="name === 'HistoryPanel'">
    <HistoryPanel :can-undo="edits > 0" :can-redo="edits < 2" @undo="edits--" @redo="edits++" />
    <output>{{ edits }} applied changes</output>
  </template>
  <MainMenu v-else-if="name === 'MainMenu' || name === 'MainMenuItem'" aria-label="Workspace sections">
    <MainMenuItem v-for="item in items" :key="item.value" :label="item.label" :active="selected === item.value" @click="selected = item.value" />
  </MainMenu>
  <Menubar v-else-if="name === 'Menubar'" label="Workspace commands" :groups="groups" @select="result = $event.label" />
  <NavigationMenu v-else-if="name === 'NavigationMenu'" label="Workspace navigation" :groups="navigation" />
  <template v-else-if="name === 'Pagination'">
    <Pagination v-model="page" :count="5" label="Collection pages" variant="numbered" />
    <output>Page {{ page }} of 5</output>
  </template>
  <template v-else-if="name === 'Tab' || name === 'Tabs'">
    <Tabs v-model="selected" :items="items" label="Workspace views">
      <template v-if="name === 'Tab'" #tabs>
        <Tab v-for="item in items" :key="item.value" :value="item.value">{{ item.label }}</Tab>
      </template>
      <template #overview><div class="example-panel">Collection overview</div></template>
      <template #settings><div class="example-panel">Collection settings</div></template>
    </Tabs>
  </template>
  <Text v-if="result" role="status">Selected {{ result }}</Text>
</template>
