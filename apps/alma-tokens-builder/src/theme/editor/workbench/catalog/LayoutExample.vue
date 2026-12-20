<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/ds-vue'

import { ref } from 'vue';
import {
  AccordionSection, AspectRatio, Button, Container, Content, Direction, Field, Footer, Form, GroupHeader,
  Inline, Inset, Layout, List, ListItem, Resizable, ScrollView, VirtualList, Section, SectionHeader, Separator, Sidebar,
  Spacer, Stack, Surface, SurfaceHeader, Text, TextInput, ValuesGroup,
} from '@alma-tokens/ds-vue';
import type { ComponentName } from './entries';

defineProps<{ name: ComponentName }>();

const collection = ref('');
</script>

<template>
  <AccordionSection v-if="name === 'AccordionSection'" title="Export settings" expandable>
    <Text>Include semantic token references.</Text>
  </AccordionSection>
  <AspectRatio v-else-if="name === 'AspectRatio'" :ratio="2"><div class="example-panel example-center">2:1</div></AspectRatio>
  <Container v-else-if="name === 'Container'" class="example-panel"><Text>Workspace container</Text></Container>
  <Content v-else-if="name === 'Content'" class="example-panel"><Text>Collection content</Text></Content>
  <Direction v-else-if="name === 'Direction'" dir="rtl" locale="ar"><div class="example-panel"><Text lang="ar">عرض مساحة العمل</Text></div></Direction>
  <Field v-else-if="name === 'Field'" label="Collection name"><TextInput v-model="collection" placeholder="Workspace" /></Field>
  <template v-else-if="name === 'Footer'">
    <Text>Export settings</Text>
    <Footer><Button size="md">Done</Button></Footer>
  </template>
  <Form v-else-if="name === 'Form'" label="Collection settings" @submit.prevent>
    <Field label="Collection name"><TextInput v-model="collection" /></Field>
    <Field label="Description"><TextInput /></Field>
  </Form>
  <GroupHeader v-else-if="name === 'GroupHeader'" title="Export options" />
  <Inline v-else-if="name === 'Inline'" :gap="`var(--${dsPrefix}-sizing-spacing-4)`">
    <Button size="md">Cancel</Button><Button size="md" intent="accent">Save</Button>
  </Inline>
  <Surface v-else-if="name === 'Inset'" class="example-panel">
    <Inset horizontal="lg" vertical="md"><Text>Inset content</Text></Inset>
  </Surface>
  <Layout v-else-if="name === 'Layout'" layout-mode="grid" grid-template="1fr 1fr" gap="md">
    <div class="example-panel">Tokens</div><div class="example-panel">Preview</div>
  </Layout>
  <List v-else-if="name === 'List' || name === 'ListItem'">
    <ListItem v-for="item in ['Colors', 'Typography', 'Geometry']" :key="item" divider><Text>{{ item }}</Text></ListItem>
  </List>
  <Resizable v-else-if="name === 'Resizable'" label="Resize preview">
    <template #first><div class="example-panel">Tokens</div></template>
    <template #second><div class="example-panel">Preview</div></template>
  </Resizable>
  <ScrollView v-else-if="name === 'ScrollView'" label="Token list" style="block-size: 145px">
    <div v-for="number in 12" :key="number" class="example-panel">Token {{ number }}</div>
  </ScrollView>
  <VirtualList v-else-if="name === 'VirtualList'" :items="Array.from({ length: 1000 }, (_, index) => index + 1)" :item-key="(item: number) => String(item)" :estimated-size="36" :style="{ blockSize: `calc(5 * var(--${dsPrefix}-sizing-size-6))` }" aria-label="Virtual token list">
    <template #default="{ item }"><ListItem divider><Text>Token {{ item }}</Text></ListItem></template>
  </VirtualList>
  <Section v-else-if="name === 'Section'" layout="content" class="example-panel">
    <SectionHeader title="Export settings" description="Choose a format and scope." />
  </Section>
  <SectionHeader v-else-if="name === 'SectionHeader'" title="Workspace" description="Manage your token collections.">
    <template #actions><Button size="sm">Edit</Button></template>
  </SectionHeader>
  <template v-else-if="name === 'Separator'"><Text>Appearance</Text><Separator /><Text>Geometry</Text></template>
  <Layout v-else-if="name === 'Sidebar'" orientation="horizontal" gap="sm">
    <Sidebar width="112px" divider><Text>Collections</Text><Text>Exports</Text></Sidebar>
    <div class="example-panel">Workspace</div>
  </Layout>
  <Inline v-else-if="name === 'Spacer'"><Text>Collection</Text><Spacer /><Button size="sm">Edit</Button></Inline>
  <Stack v-else-if="name === 'Stack'" :gap="12"><div class="example-panel">Colors</div><div class="example-panel">Type</div></Stack>
  <SurfaceHeader v-else-if="name === 'SurfaceHeader'" title="Palette editor" subtitle="Adjust the accent scale." />
  <ValuesGroup v-else-if="name === 'ValuesGroup'"><Text>Minimum 16</Text><Text>Maximum 64</Text></ValuesGroup>
</template>
