<script setup lang="ts">
import { ref } from 'vue';
import { Avatar, Badge, Button, Card, Field, SearchInput, Separator, Text, TextInput } from '@alma-tokens/ds-vue';

const section = ref('Collections');
const name = ref('Alma');
const search = ref('');
const saved = ref(false);
</script>

<template>
  <div class="workspace-composition">
    <aside class="workspace-composition-sidebar">
      <div class="workspace-composition-heading"><Avatar initials="A" label="Alma" /><Text variant="title-sm">Workspace</Text></div>
      <SearchInput v-model="search" placeholder="Search" aria-label="Search workspace" />
      <Button v-for="item in ['Collections', 'Members', 'Settings']" v-show="item.toLowerCase().includes(search.toLowerCase())" :key="item"
        intent="neutral" :treatment="section === item ? 'subtle' : 'transparent'" :pressed="section === item" @click="section = item">{{ item }}</Button>
    </aside>
    <div class="workspace-composition-content">
      <div class="workspace-composition-heading"><Text as="h3" variant="title-md">{{ section }}</Text><Badge intent="success">Active</Badge></div>
      <Card class="workspace-composition-card">
        <Text variant="title-sm">Collection settings</Text>
        <Text variant="body-sm" color="secondary">Manage this workspace collection.</Text>
        <Separator />
        <Field label="Name"><TextInput v-model="name" @update:model-value="saved = false" /></Field>
        <div class="workspace-composition-heading">
          <Button intent="neutral" treatment="subtle" size="md" @click="name = 'Alma'; saved = false">Reset</Button>
          <Button intent="action" treatment="solid" size="md" @click="saved = true">Save changes</Button>
          <Text v-if="saved" role="status" variant="label-sm">Saved</Text>
        </div>
      </Card>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '../../../../../../../packages/tokens/scss/prefix' as *;
.workspace-composition {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
  background: var(--#{$prefix}-color-page-bg);
  border: var(--#{$prefix}-sizing-strokewidth-2) solid var(--#{$prefix}-color-separator-default-border);
  border-radius: var(--#{$prefix}-sizing-radius-4);
  overflow: hidden;
  width: 100%;
}
.workspace-composition-sidebar, .workspace-composition-content, .workspace-composition-card {
  display: flex;
  flex-direction: column;
  gap: var(--#{$prefix}-sizing-spacing-4);
  min-width: 0;
  padding: var(--#{$prefix}-sizing-spacing-5);
}
.workspace-composition-sidebar {
  background: var(--#{$prefix}-color-sidebar-default-bg, var(--#{$prefix}-color-panel-bg));
  border-inline-end: var(--#{$prefix}-sizing-strokewidth-2) solid var(--#{$prefix}-color-separator-default-border);
}
.workspace-composition-heading { display: flex; align-items: center; flex-wrap: wrap; gap: var(--#{$prefix}-sizing-spacing-4); }
.workspace-composition-heading h3 { margin: 0; }
@media (max-width: 520px) {
  .workspace-composition { grid-template-columns: minmax(0, 1fr); }
}
</style>
