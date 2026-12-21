<script setup lang="ts">
import { slotOverrides, useSlotHosts } from './slotHosts';
import { computed, inject, ref } from 'vue';
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger, AlmaBrand, Attachment, Avatar, Bubble, Button, Chart,
  Code, CodeBlock, Collapsible, ColorSwatch, DataTable, Icon, Image, Kbd, Link, LogoThumbnail, Marker, Message, MessageScroller,
  MetaInfo, PalettePreview, PaletteStripItem, PaletteSwatch, RangeBar, ScaleBar, StaticField, Swatch, SwatchPreview,
  Table, Text, Trace, ValueField, ColorPaletteIcon,
  type DataTableColumn, type TraceStep,
} from '@alma-tokens/ds-vue';
import { slotIcons } from '../product/brand';
import type { CatalogExampleProps } from './entries';

const props = defineProps<CatalogExampleProps>();
const overrides = inject(slotOverrides);
const kit = useSlotHosts(props, {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger, Attachment, Bubble, Code,
  CodeBlock, Collapsible, Icon, Kbd, Link, LogoThumbnail, Marker,
  Message, MessageScroller, MetaInfo, PalettePreview, StaticField, Table, Text,
  Trace, ValueField,
});

const rows = [
  { name: 'Workspace', files: 12 }, { name: 'Archive', files: 3 },
  { name: 'Shared', files: 8 }, { name: 'Drafts', files: 5 },
];
const columns: DataTableColumn<typeof rows[number]>[] = [
  { key: 'name', label: 'Collection', value: row => row.name, sortable: true },
  { key: 'files', label: 'Files', value: row => row.files, sortable: true },
];
const data = rows.map(row => ({ label: row.name, value: row.files }));
const code = JSON.stringify({
  style: 'base-nova', rsc: true,
  tailwind: { config: '', css: 'app/globals.css', baseColor: 'neutral', cssVariables: true },
}, null, 2);
const palette = [
  { id: 'iris', name: 'Iris', color: '#6854c5' },
  { id: 'plum', name: 'Plum', color: '#a254a8' },
  { id: 'rose', name: 'Rose', color: '#d16c90' },
  { id: 'peach', name: 'Peach', color: '#e9a487' },
];
const selectedColor = ref(palette[0]);
const updates = ref(0);
const accordionExample = computed(() => props.name.startsWith('Accordion'));
const steps: TraceStep[] = [
  { id: 'review', title: 'Review settings', detail: 'Checked the export format.', status: 'complete' },
  { id: 'export', title: 'Prepare export', status: 'running' },
];
</script>

<template>
  <kit.Accordion v-if="accordionExample" v-bind="name === 'Accordion' ? variant : undefined" aria-label="Export details">
    <kit.AccordionItem v-bind="name === 'AccordionItem' ? variant : undefined" value="format">
      <kit.AccordionTrigger>Export format</kit.AccordionTrigger>
      <kit.AccordionContent><kit.Text>CSS custom properties and token references.</kit.Text></kit.AccordionContent>
    </kit.AccordionItem>
    <kit.AccordionItem v-bind="name === 'AccordionItem' ? variant : undefined" value="scope">
      <kit.AccordionTrigger>Included tokens</kit.AccordionTrigger>
      <kit.AccordionContent><kit.Text>Colors, geometry and typography.</kit.Text></kit.AccordionContent>
    </kit.AccordionItem>
  </kit.Accordion>
  <AlmaBrand v-else-if="name === 'AlmaBrand'" v-bind="variant" />
  <kit.Attachment v-else-if="name === 'Attachment'" name="workspace.json" description="24 KB" :progress="0.65" v-bind="variant" />
  <Avatar v-else-if="name === 'Avatar'" label="Alex Rivera" initials="AR" v-bind="variant" />
  <kit.Bubble v-else-if="name === 'Bubble'" v-bind="variant">The latest export is ready.</kit.Bubble>
  <Chart v-else-if="name === 'Chart'" label="Files by collection" :data="data" v-bind="variant" />
  <kit.Code v-else-if="name === 'Code'" :code="code" title="components.json" language="json" :line-numbers="false" :active-line="8" v-bind="variant" />
  <kit.CodeBlock v-else-if="name === 'CodeBlock'" :code="code" title="components.json" language="json" :line-numbers="false" :active-line="8" v-bind="variant" />
  <kit.Collapsible v-else-if="name === 'Collapsible'" label="Show details" v-bind="variant"><kit.Text>Updated today.</kit.Text></kit.Collapsible>
  <ColorSwatch v-else-if="name === 'ColorSwatch'" color="#6854c5" :alpha="0.7" />
  <DataTable
    v-else-if="name === 'DataTable'" label="Collections" :rows="rows" :columns="columns"
    :row-key="row => row.name" :page-size="2" filterable v-bind="variant" />
  <kit.Icon v-else-if="name === 'Icon' && overrides?.default" v-bind="variant" :label="label" />
  <kit.Icon v-else-if="name === 'Icon' && variant" v-bind="variant" :name="slotIcons.find(name => name === label) ?? 'check'" :label="label" />
  <div v-else-if="name === 'Icon'" class="example-row"><kit.Icon v-bind="variant" name="arrow-up" label="Up" /><kit.Icon v-bind="variant" name="check" label="Check" /><kit.Icon v-bind="variant" name="arrow-down" label="Download" /></div>
  <Image v-else-if="name === 'Image'" v-bind="variant" />
  <div v-else-if="name === 'Kbd'"><kit.Kbd>⌘</kit.Kbd> + <kit.Kbd>K</kit.Kbd></div>
  <kit.Link v-else-if="name === 'Link'" href="#collection-details" v-bind="variant">Collection details</kit.Link>
  <kit.LogoThumbnail v-else-if="name === 'LogoThumbnail'" label="Palette" v-bind="variant"><ColorPaletteIcon /></kit.LogoThumbnail>
  <kit.Marker v-else-if="name === 'Marker'" v-bind="variant">Today</kit.Marker>
  <kit.Message v-else-if="name === 'Message'" author="Alex" time="09:41" datetime="09:41" v-bind="variant">
    <template #avatar><Avatar label="Alex" initials="A" /></template>
    The colors are ready for review.
  </kit.Message>
  <template v-else-if="name === 'MessageScroller'">
    <kit.MessageScroller label="Workspace conversation" style="block-size: 170px">
      <kit.Marker>Today</kit.Marker>
      <kit.Message author="Alex">Can you share the latest export?</kit.Message>
      <kit.Message align="end" author="Sam">The export is ready.</kit.Message>
      <kit.Message v-for="number in updates" :key="number" author="Sam">Update {{ number }}</kit.Message>
    </kit.MessageScroller>
    <Button size="md" @click="updates++">Add message</Button>
  </template>
  <kit.MetaInfo v-else-if="name === 'MetaInfo'" message="Alma Tokens" version="0.1.0" />
  <template v-else-if="name === 'PalettePreview' || name === 'PaletteStripItem'">
    <kit.PalettePreview v-if="name === 'PalettePreview'" :items="palette" layout="grid" @select="selectedColor = $event" v-bind="variant" />
    <PaletteStripItem v-else title="Accent colors" :items="palette" selected v-bind="variant" @select="selectedColor = $event" />
    <output>{{ selectedColor.color }}</output>
  </template>
  <PaletteSwatch v-else-if="name === 'PaletteSwatch'" name="Iris" color="#6854c5" size="grid" v-bind="variant" />
  <RangeBar v-else-if="name === 'RangeBar'" :start="28" :end="74" aria-label="Preferred range" />
  <ScaleBar v-else-if="name === 'ScaleBar'" :value="64" aria-label="Saturation" />
  <kit.StaticField v-else-if="name === 'StaticField'" value="#6854C5" align="start" v-bind="variant" />
  <Swatch v-else-if="name === 'Swatch'" hex="#6854c5" size="lg" v-bind="variant" />
  <SwatchPreview v-else-if="name === 'SwatchPreview'" name="Iris" color="#6854c5" v-bind="variant" />
  <kit.Table v-else-if="name === 'Table'" caption="Files by collection" v-bind="variant">
    <thead><tr><th scope="col">Collection</th><th scope="col">Files</th></tr></thead>
    <tbody><tr v-for="row in rows" :key="row.name"><th scope="row">{{ row.name }}</th><td>{{ row.files }}</td></tr></tbody>
  </kit.Table>
  <kit.Text v-else-if="name === 'Text' && variant" v-bind="variant">{{ label || 'Workspace typography' }}</kit.Text>
  <template v-else-if="name === 'Text'">
    <kit.Text as="h2" variant="title-md">Workspace typography</kit.Text>
    <kit.Text as="h3" variant="subhead-sm">SUBHEAD</kit.Text>
    <kit.Text as="p" variant="body-md">Use the body style for descriptions and longer text.</kit.Text>
    <kit.Text variant="label-md" color="secondary">Secondary label</kit.Text>
  </template>
  <kit.Trace v-else-if="name === 'Trace'" :steps="steps" />
  <kit.ValueField v-else-if="name === 'ValueField'" label="Hue" value="255°" v-bind="variant" />
</template>
