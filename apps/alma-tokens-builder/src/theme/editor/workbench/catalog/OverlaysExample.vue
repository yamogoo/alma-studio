<script setup lang="ts">
import { useSlotHosts } from './slotHosts';
import { ref } from 'vue';
import {
  ActionSheet, ActionSheetHeader, AlertDialog, Button, ContextMenu, Dialog, Drawer,
  HoverCard, Menu, MenuItem, Popover, Sheet, Surface, Text, Tooltip,
} from '@alma-tokens/ds-vue';
import type { CatalogExampleProps } from './entries';

const props = defineProps<CatalogExampleProps>();
const kit = useSlotHosts(props, {
  ActionSheet, ActionSheetHeader, AlertDialog, ContextMenu, Dialog, Drawer, HoverCard,
  Menu, MenuItem, Popover, Sheet, Tooltip,
});

const open = ref(false);
const headerVisible = ref(true);
const result = ref('');
const surface = ref('hls');
const surfaces = [{ value: 'hls', label: 'HLS' }, { value: 'rgb', label: 'RGB surface' }];
const items: MenuItem[] = [
  { value: 'edit', label: 'Edit title' },
  { value: 'duplicate', label: 'Duplicate' },
  { value: 'archive', label: 'Archive' },
];
</script>

<template>
  <template v-if="name === 'ActionSheet'">
    <Button size="md" @click="open = true">Open action sheet</Button>
    <kit.ActionSheet v-model:open="open" title="Collection actions">
      <Button size="md" @click="result = 'Duplicated'; open = false">Duplicate collection</Button>
    </kit.ActionSheet>
  </template>
  <template v-else-if="name === 'ActionSheetHeader'">
    <Surface v-if="headerVisible" class="example-panel">
      <kit.ActionSheetHeader v-bind="variant" title="Collection actions" subtitle="Choose an action" @close="headerVisible = false" />
    </Surface>
    <Button v-else size="md" @click="headerVisible = true">Show panel header</Button>
  </template>
  <kit.AlertDialog
    v-else-if="name === 'AlertDialog'" title="Archive this collection?"
    description="You can restore it from the archive." confirm-label="Archive" destructive @confirm="result = 'Archived'" v-bind="variant">
    <template #trigger><Button size="md">Archive collection</Button></template>
  </kit.AlertDialog>
  <kit.ContextMenu v-else-if="name === 'ContextMenu'" label="Collection actions" :items="items" @select="result = $event.label" v-bind="variant">
    <Button size="md">Right-click for actions</Button>
  </kit.ContextMenu>
  <kit.Dialog v-else-if="name === 'Dialog'" title="Export collection" description="Download the collection as a token file." v-bind="variant">
    <template #trigger><Button size="md">Open dialog</Button></template>
  </kit.Dialog>
  <kit.Drawer v-else-if="name === 'Drawer'" title="Export options" description="Choose an export format." v-bind="variant">
    <template #trigger><Button size="md">Open drawer</Button></template>
  </kit.Drawer>
  <kit.HoverCard v-else-if="name === 'HoverCard'" v-bind="variant">
    <template #trigger><a href="#workspace">View workspace</a></template>
    <Text>Three active collections.</Text>
  </kit.HoverCard>
  <kit.Menu
    v-else-if="name === 'Menu'" label="Color surface" :items="surfaces" :selected-value="surface"
    @select="surface = String($event.value)" v-bind="variant" />
  <div v-else-if="name === 'MenuItem'" style="max-inline-size: 240px">
    <kit.MenuItem
      v-for="item in surfaces" :key="item.value" :label="item.label"
      :active="surface === item.value" :selected="surface === item.value" v-bind="variant" @click="surface = item.value"
    />
  </div>
  <kit.Popover v-else-if="name === 'Popover'" title="Color surface" size="sm" v-bind="variant">
    <template #trigger><Button size="md">Choose a color surface</Button></template>
    <template #default="{ close }">
      <kit.MenuItem
        v-for="item in surfaces" :key="item.value" :label="item.label" :selected="surface === item.value"
        @click="surface = item.value; close()"
      />
    </template>
  </kit.Popover>
  <kit.Sheet v-else-if="name === 'Sheet'" title="Collection details" description="Information about the selected collection." v-bind="variant">
    <template #trigger><Button size="md">Open side panel</Button></template>
  </kit.Sheet>
  <kit.Tooltip v-else-if="name === 'Tooltip'" text="Additional collection information" v-bind="variant"><Button size="md">Hover or focus</Button></kit.Tooltip>
  <Text v-if="result" role="status">{{ result }}</Text>
</template>
