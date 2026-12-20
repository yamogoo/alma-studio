<script setup lang="ts">
import { ref } from 'vue';
import {
  ActionSheet, ActionSheetHeader, AlertDialog, Button, ContextMenu, Dialog, Drawer,
  HoverCard, Menu, MenuItem, Popover, Sheet, Surface, Text,
} from '@alma-tokens/ds-vue';
import type { ComponentName } from './entries';

defineProps<{ name: ComponentName }>();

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
    <ActionSheet v-model:open="open" title="Collection actions">
      <Button size="md" @click="result = 'Duplicated'; open = false">Duplicate collection</Button>
    </ActionSheet>
  </template>
  <template v-else-if="name === 'ActionSheetHeader'">
    <Surface v-if="headerVisible" class="example-panel">
      <ActionSheetHeader title="Collection actions" subtitle="Choose an action" @close="headerVisible = false" />
    </Surface>
    <Button v-else size="md" @click="headerVisible = true">Show panel header</Button>
  </template>
  <AlertDialog
    v-else-if="name === 'AlertDialog'" title="Archive this collection?"
    description="You can restore it from the archive." confirm-label="Archive" destructive @confirm="result = 'Archived'"
  >
    <template #trigger><Button size="md">Archive collection</Button></template>
  </AlertDialog>
  <ContextMenu v-else-if="name === 'ContextMenu'" label="Collection actions" :items="items" @select="result = $event.label">
    <Button size="md">Right-click for actions</Button>
  </ContextMenu>
  <Dialog v-else-if="name === 'Dialog'" title="Export collection" description="Download the collection as a token file.">
    <template #trigger><Button size="md">Open dialog</Button></template>
  </Dialog>
  <Drawer v-else-if="name === 'Drawer'" title="Export options" description="Choose an export format.">
    <template #trigger><Button size="md">Open drawer</Button></template>
  </Drawer>
  <HoverCard v-else-if="name === 'HoverCard'">
    <template #trigger><a href="#workspace">View workspace</a></template>
    <Text>Three active collections.</Text>
  </HoverCard>
  <Menu
    v-else-if="name === 'Menu'" label="Color surface" :items="surfaces" :selected-value="surface"
    @select="surface = String($event.value)"
  />
  <div v-else-if="name === 'MenuItem'" style="max-inline-size: 240px">
    <MenuItem
      v-for="item in surfaces" :key="item.value" :label="item.label"
      :active="surface === item.value" :selected="surface === item.value" @click="surface = item.value"
    />
  </div>
  <Popover v-else-if="name === 'Popover'" title="Color surface" size="sm">
    <template #trigger><Button size="md">Choose a color surface</Button></template>
    <template #default="{ close }">
      <MenuItem
        v-for="item in surfaces" :key="item.value" :label="item.label" :selected="surface === item.value"
        @click="surface = item.value; close()"
      />
    </template>
  </Popover>
  <Sheet v-else-if="name === 'Sheet'" title="Collection details" description="Information about the selected collection.">
    <template #trigger><Button size="md">Open side panel</Button></template>
  </Sheet>
  <Text v-if="result" role="status">{{ result }}</Text>
</template>
