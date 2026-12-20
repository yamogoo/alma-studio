<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger, Attachment, Avatar, Bubble, Button, Chart,
  Code, CodeBlock, Collapsible, ColorSwatch, DataTable, Kbd, Link, LogoThumbnail, Marker, Message, MessageScroller,
  MetaInfo, PalettePreview, PaletteStripItem, PaletteSwatch, RangeBar, ScaleBar, StaticField, Swatch, SwatchPreview,
  Table, Text, Trace, ValueField, ColorPaletteIcon,
  type DataTableColumn, type TraceStep,
} from '@alma-tokens/ds-vue';
import type { ComponentName } from './entries';

const { name } = defineProps<{ name: ComponentName }>();

const rows = [
  { name: 'Workspace', files: 12 }, { name: 'Archive', files: 3 },
  { name: 'Shared', files: 8 }, { name: 'Drafts', files: 5 },
];
const columns: DataTableColumn<typeof rows[number]>[] = [
  { key: 'name', label: 'Collection', value: row => row.name, sortable: true },
  { key: 'files', label: 'Files', value: row => row.files, sortable: true },
];
const data = rows.map(row => ({ label: row.name, value: row.files }));
const code = 'const settings = { format: "json" };';
const palette = [
  { id: 'iris', name: 'Iris', color: '#6854c5' },
  { id: 'plum', name: 'Plum', color: '#a254a8' },
  { id: 'rose', name: 'Rose', color: '#d16c90' },
  { id: 'peach', name: 'Peach', color: '#e9a487' },
];
const selectedColor = ref(palette[0]);
const updates = ref(0);
const accordionExample = computed(() => name.startsWith('Accordion'));
const steps: TraceStep[] = [
  { id: 'review', title: 'Review settings', detail: 'Checked the export format.', status: 'complete' },
  { id: 'export', title: 'Prepare export', status: 'running' },
];
</script>

<template>
  <Accordion v-if="accordionExample" aria-label="Export details">
    <AccordionItem value="format">
      <AccordionTrigger>Export format</AccordionTrigger>
      <AccordionContent><Text>CSS custom properties and token references.</Text></AccordionContent>
    </AccordionItem>
    <AccordionItem value="scope">
      <AccordionTrigger>Included tokens</AccordionTrigger>
      <AccordionContent><Text>Colors, geometry and typography.</Text></AccordionContent>
    </AccordionItem>
  </Accordion>
  <Attachment v-else-if="name === 'Attachment'" name="workspace.json" description="24 KB" :progress="0.65" />
  <Avatar v-else-if="name === 'Avatar'" label="Alex Rivera" initials="AR" />
  <Bubble v-else-if="name === 'Bubble'">The latest export is ready.</Bubble>
  <Chart v-else-if="name === 'Chart'" label="Files by collection" :data="data" />
  <Code v-else-if="name === 'Code'" :code="code" language="javascript" />
  <CodeBlock v-else-if="name === 'CodeBlock'" title="Export settings" :code="code" language="javascript" />
  <Collapsible v-else-if="name === 'Collapsible'" label="Show details"><Text>Updated today.</Text></Collapsible>
  <ColorSwatch v-else-if="name === 'ColorSwatch'" color="#6854c5" :alpha="0.7" />
  <DataTable
    v-else-if="name === 'DataTable'" label="Collections" :rows="rows" :columns="columns"
    :row-key="row => row.name" :page-size="2" filterable
  />
  <div v-else-if="name === 'Kbd'"><Kbd>⌘</Kbd> + <Kbd>K</Kbd></div>
  <Link v-else-if="name === 'Link'" href="#collection-details">Collection details</Link>
  <LogoThumbnail v-else-if="name === 'LogoThumbnail'" label="Palette"><ColorPaletteIcon /></LogoThumbnail>
  <Marker v-else-if="name === 'Marker'">Today</Marker>
  <Message v-else-if="name === 'Message'" author="Alex" time="09:41" datetime="09:41">
    <template #avatar><Avatar label="Alex" initials="A" /></template>
    The colors are ready for review.
  </Message>
  <template v-else-if="name === 'MessageScroller'">
    <MessageScroller label="Workspace conversation" style="block-size: 170px">
      <Marker>Today</Marker>
      <Message author="Alex">Can you share the latest export?</Message>
      <Message align="end" author="Sam">The export is ready.</Message>
      <Message v-for="number in updates" :key="number" author="Sam">Update {{ number }}</Message>
    </MessageScroller>
    <Button size="md" @click="updates++">Add message</Button>
  </template>
  <MetaInfo v-else-if="name === 'MetaInfo'" message="Alma Tokens" version="0.1.0" />
  <template v-else-if="name === 'PalettePreview' || name === 'PaletteStripItem'">
    <PalettePreview v-if="name === 'PalettePreview'" :items="palette" layout="grid" @select="selectedColor = $event" />
    <PaletteStripItem v-else title="Accent colors" :items="palette" selected @select="selectedColor = $event" />
    <output>{{ selectedColor.color }}</output>
  </template>
  <PaletteSwatch v-else-if="name === 'PaletteSwatch'" name="Iris" color="#6854c5" size="grid" />
  <RangeBar v-else-if="name === 'RangeBar'" :start="28" :end="74" aria-label="Preferred range" />
  <ScaleBar v-else-if="name === 'ScaleBar'" :value="64" aria-label="Saturation" />
  <StaticField v-else-if="name === 'StaticField'" value="#6854C5" align="start" />
  <Swatch v-else-if="name === 'Swatch'" hex="#6854c5" size="lg" />
  <SwatchPreview v-else-if="name === 'SwatchPreview'" name="Iris" color="#6854c5" />
  <Table v-else-if="name === 'Table'" caption="Files by collection">
    <thead><tr><th scope="col">Collection</th><th scope="col">Files</th></tr></thead>
    <tbody><tr v-for="row in rows" :key="row.name"><th scope="row">{{ row.name }}</th><td>{{ row.files }}</td></tr></tbody>
  </Table>
  <template v-else-if="name === 'Text'">
    <Text as="h2" variant="title-md">Workspace typography</Text>
    <Text as="p" variant="body-md">Use the body style for descriptions and longer text.</Text>
    <Text variant="label-md" color="secondary">Secondary label</Text>
  </template>
  <Trace v-else-if="name === 'Trace'" :steps="steps" />
  <ValueField v-else-if="name === 'ValueField'" label="Hue" value="255°" />
</template>
