<script setup lang="ts">
import { slotOverrides, useSlotHosts } from './slotHosts';
import { dsPrefix } from '@alma-tokens/ds-vue'

import { inject, ref } from 'vue';
import {
  AccordionSection, AspectRatio, Button, Container, Content, Direction, Field, Footer, Form, Group, GroupHeader,
  Inline, Inset, Layout, List, ListItem, Resizable, ScrollView, VirtualList, Section, SectionHeader, Separator, Sidebar,
  Spacer, Stack, Surface, SurfaceHeader, Text, TextInput, ValuesGroup, ZoomCanvas,
} from '@alma-tokens/ds-vue';
import type { CatalogExampleProps } from './entries';

const props = defineProps<CatalogExampleProps>();
const overrides = inject(slotOverrides);
const kit = useSlotHosts(props, {
  AccordionSection, AspectRatio, Container, Content, Direction, Field, Footer,
  Form, Group, Inline, Inset, Layout, List, ListItem, Resizable,
  ScrollView, Section, SectionHeader, Sidebar, Stack, ValuesGroup,
  ZoomCanvas,
});

const collection = ref('');
</script>

<template>
  <kit.AccordionSection v-if="name === 'AccordionSection'" title="Export settings" expandable v-bind="variant">
    <Text>Include semantic token references.</Text>
  </kit.AccordionSection>
  <kit.AspectRatio v-else-if="name === 'AspectRatio'" :ratio="2"><div class="example-panel example-center">2:1</div></kit.AspectRatio>
  <kit.Container v-else-if="name === 'Container'" class="example-panel"><Text>Workspace container</Text></kit.Container>
  <kit.Content v-else-if="name === 'Content'" class="example-panel"><Text>Collection content</Text></kit.Content>
  <kit.Direction v-else-if="name === 'Direction'" dir="rtl" locale="ar" v-bind="variant"><div class="example-panel"><Text lang="ar">عرض مساحة العمل</Text></div></kit.Direction>
  <kit.Field v-else-if="name === 'Field'" :label="label || 'Collection name'" />
  <template v-else-if="name === 'Footer'">
    <Text>Export settings</Text>
    <kit.Footer v-bind="variant"><Button size="md">Done</Button></kit.Footer>
  </template>
  <kit.Form v-else-if="name === 'Form'" label="Collection settings" @submit.prevent v-bind="variant">
    <kit.Field label="Collection name"><TextInput v-model="collection" /></kit.Field>
    <kit.Field label="Description"><TextInput /></kit.Field>
  </kit.Form>
  <kit.Group v-else-if="name === 'Group'" v-bind="variant">
    <div class="example-panel">Colors</div>
    <div class="example-panel">Type</div>
  </kit.Group>
  <GroupHeader v-else-if="name === 'GroupHeader'" title="Export options" v-bind="variant" />
  <kit.Inline v-else-if="name === 'Inline'" :gap="`var(--${dsPrefix}-sizing-spacing-4)`">
    <Button size="md">Cancel</Button><Button size="md" intent="accent">Save</Button>
  </kit.Inline>
  <Surface v-else-if="name === 'Inset'" class="example-panel">
    <kit.Inset horizontal="lg" vertical="md" v-bind="variant"><Text>Inset content</Text></kit.Inset>
  </Surface>
  <kit.Layout v-else-if="name === 'Layout'" layout-mode="grid" grid-template="1fr 1fr" gap="md" v-bind="variant">
    <div class="example-panel">Tokens</div><div class="example-panel">Preview</div>
  </kit.Layout>
  <kit.List v-else-if="name === 'List' || name === 'ListItem'">
    <kit.ListItem v-for="item in ['Colors', 'Typography', 'Geometry']" :key="item" divider v-bind="name === 'ListItem' ? variant : undefined"><Text>{{ item }}</Text></kit.ListItem>
  </kit.List>
  <kit.Resizable v-else-if="name === 'Resizable'" label="Resize preview" v-bind="variant">
    <template #first><div class="example-panel">Tokens</div></template>
    <template #second><div class="example-panel">Preview</div></template>
  </kit.Resizable>
  <kit.ScrollView v-else-if="name === 'ScrollView'" label="Token list" style="block-size: 145px" v-bind="variant">
    <div v-for="number in 12" :key="number" class="example-panel">Token {{ number }}</div>
  </kit.ScrollView>
  <VirtualList v-else-if="name === 'VirtualList'" :items="Array.from({ length: 1000 }, (_, index) => index + 1)" :item-key="(item: number) => String(item)" :estimated-size="36" :style="{ blockSize: `calc(5 * var(--${dsPrefix}-sizing-size-7))` }" aria-label="Virtual token list">
    <template #default="{ item }">
      <component v-if="overrides?.default" :is="overrides.default" />
      <kit.ListItem v-else divider><Text>Token {{ item }}</Text></kit.ListItem>
    </template>
  </VirtualList>
  <kit.ZoomCanvas v-else-if="name === 'ZoomCanvas'" label="Pan and zoom preview" :style="{ blockSize: `calc(4 * var(--${dsPrefix}-sizing-size-9))`, background: `var(--${dsPrefix}-color-canvas-bg)`, borderRadius: `var(--${dsPrefix}-sizing-radius-3)` }">
    <div class="example-stack">
      <div class="example-panel"><Text>Colors</Text></div>
      <div class="example-panel"><Text>Typography</Text></div>
      <div class="example-panel"><Text>Geometry</Text></div>
    </div>
  </kit.ZoomCanvas>
  <kit.Section v-else-if="name === 'Section'" layout="content" class="example-panel">
    <kit.SectionHeader title="Export settings" description="Choose a format and scope." />
  </kit.Section>
  <kit.SectionHeader v-else-if="name === 'SectionHeader'" title="Workspace" description="Manage your token collections.">
    <template #actions><Button size="sm">Edit</Button></template>
  </kit.SectionHeader>
  <template v-else-if="name === 'Separator'"><Text>Appearance</Text><Separator v-bind="variant" /><Text>Geometry</Text></template>
  <kit.Layout v-else-if="name === 'Sidebar'" orientation="horizontal" gap="sm">
    <kit.Sidebar width="112px" divider v-bind="variant"><Text>Collections</Text><Text>Exports</Text></kit.Sidebar>
    <div class="example-panel">Workspace</div>
  </kit.Layout>
  <kit.Inline v-else-if="name === 'Spacer'"><Text>Collection</Text><Spacer v-bind="variant" /><Button size="sm">Edit</Button></kit.Inline>
  <kit.Stack v-else-if="name === 'Stack'" :gap="12"><div class="example-panel">Colors</div><div class="example-panel">Type</div></kit.Stack>
  <SurfaceHeader v-else-if="name === 'SurfaceHeader'" title="Palette editor" subtitle="Adjust the accent scale." />
  <kit.ValuesGroup v-else-if="name === 'ValuesGroup'"><Text>Minimum 16</Text><Text>Maximum 64</Text></kit.ValuesGroup>
</template>
