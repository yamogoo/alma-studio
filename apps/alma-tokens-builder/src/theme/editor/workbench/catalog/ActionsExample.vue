<script setup lang="ts">
import { ref } from 'vue';
import { Button, ButtonGroup, IconButton, InfoButton, PlusIcon, SplitButton, Toggle, ToggleGroup } from '@alma-tokens/ds-vue';
import type { ComponentName } from './entries';

defineProps<{ name: ComponentName }>();

const actions = [{ value: 'css', label: 'Export CSS' }, { value: 'json', label: 'Export JSON' }];
const layouts = [{ value: 'grid', label: 'Grid' }, { value: 'list', label: 'List' }];
const layout = ref(['grid']);
const format = ref<string | number | null>('css');
const count = ref(0);
const result = ref('');
</script>

<template>
  <ButtonGroup v-if="name === 'ButtonGroup'" label="View actions">
    <Button size="md" @click="result = 'Grid view'">Grid</Button>
    <Button size="md" @click="result = 'List view'">List</Button>
  </ButtonGroup>
  <template v-else-if="name === 'IconButton'">
    <IconButton size="md" label="Add item" @click="count++"><PlusIcon /></IconButton>
    <output aria-label="Items added">{{ count }}</output>
  </template>
  <InfoButton v-else-if="name === 'InfoButton'" label="About exports">Exports include the active profile.</InfoButton>
  <SplitButton
    v-else-if="name === 'SplitButton'"
    v-model:selected-value="format"
    label="Export"
    :items="actions"
    @click="result = actions.find(action => action.value === format)?.label ?? 'Export'"
  />
  <Toggle v-else-if="name === 'Toggle'">Show grid</Toggle>
  <ToggleGroup v-else-if="name === 'ToggleGroup'" v-model="layout" label="View layout" :options="layouts" />
  <output v-if="result">{{ result }}</output>
</template>
