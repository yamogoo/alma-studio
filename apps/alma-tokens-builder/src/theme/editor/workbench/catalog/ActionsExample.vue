<script setup lang="ts">
import { useSlotHosts } from './slotHosts';
import { ref } from 'vue';
import { Button, buttonIntents, ButtonGroup, Checkbox, IconButton, InfoButton, PlusIcon, RadioButton, RadioGroup, SplitButton, Toggle, ToggleGroup } from '@alma-tokens/ds-vue';
import { intentLabel, type CatalogExampleProps } from './entries';

const props = defineProps<CatalogExampleProps>();
const kit = useSlotHosts(props, {
  Button, ButtonGroup, IconButton, InfoButton, RadioButton, SplitButton, Toggle,
});

const actions = [{ value: 'css', label: 'Export CSS' }, { value: 'json', label: 'Export JSON' }];
const layouts = [{ value: 'grid', label: 'Grid' }, { value: 'list', label: 'List' }];
const layout = ref(['grid']);
const format = ref<string | number | null>('css');
const count = ref(0);
const checked = ref(props.variant?.modelValue === true);
const radio = ref<string | null>('grid');
const result = ref('');
</script>

<template>
  <kit.Button v-if="name === 'Button' && variant" v-bind="variant" :aria-label="label" @click="count++">{{ label || 'Button' }}</kit.Button>
  <template v-else-if="name === 'Button'">
    <div class="button-intents" role="group" aria-label="Button intents">
      <kit.Button v-for="intent in buttonIntents" :key="intent" :intent="intent" treatment="solid"
        :prominence="intent === 'debug' ? 'high' : 'low'" @click="count++">
        {{ intentLabel(intent) }}
      </kit.Button>
    </div>
    <div class="button-examples">
      <kit.Button intent="action" treatment="solid" @click="count++">Primary action</kit.Button>
      <kit.Button intent="neutral" treatment="subtle" @click="count++">Secondary action</kit.Button>
      <kit.Button intent="action" treatment="transparent" @click="count++">Tertiary action</kit.Button>
      <kit.Button intent="action" treatment="solid" disabled>Disabled</kit.Button>
    </div>
    <kit.Button as="div" size="lg" intent="neutral" treatment="subtle" aria-label="Nested controls">
      Button
      <template #trailing-slot><kit.Button size="sm" intent="action" treatment="solid" radius-strategy="harmonic" @click="count++">Action</kit.Button></template>
    </kit.Button>
    <output v-if="count">Actions: {{ count }}</output>
  </template>
  <kit.ButtonGroup v-else-if="name === 'ButtonGroup'" label="View actions" v-bind="variant">
    <kit.Button size="md" intent="neutral" treatment="subtle" :pressed="result === 'Grid view'" @click="result = 'Grid view'">Grid</kit.Button>
    <kit.Button size="md" intent="neutral" treatment="subtle" :pressed="result === 'List view'" @click="result = 'List view'">List</kit.Button>
  </kit.ButtonGroup>
  <label v-else-if="name === 'Checkbox'" class="example-row"><Checkbox v-bind="variant" v-model="checked" /> Include references</label>
  <RadioGroup v-else-if="name === 'RadioButton'" v-model="radio" label="View layout">
    <kit.RadioButton v-bind="variant" value="grid" label="Grid" />
    <kit.RadioButton v-bind="variant" value="list" label="List" />
    <kit.RadioButton v-if="!variant" value="locked" label="Unavailable" disabled />
  </RadioGroup>
  <template v-else-if="name === 'IconButton'">
    <kit.IconButton size="md" label="Add item" v-bind="variant" @click="count++"><PlusIcon /></kit.IconButton>
    <output v-if="!variant" aria-label="Items added">{{ count }}</output>
  </template>
  <kit.InfoButton v-else-if="name === 'InfoButton'" label="About exports" v-bind="variant">Exports include the active profile.</kit.InfoButton>
  <kit.SplitButton
    v-else-if="name === 'SplitButton'"
    v-model:selected-value="format"
    label="Export"
    :items="actions"
    @click="result = actions.find(action => action.value === format)?.label ?? 'Export'" v-bind="variant" />
  <kit.Toggle v-else-if="name === 'Toggle'" v-bind="variant" v-model="checked">Show grid</kit.Toggle>
  <ToggleGroup v-else-if="name === 'ToggleGroup'" v-model="layout" label="View layout" :options="layouts" v-bind="variant" />
  <output v-if="result">{{ result }}</output>
</template>

<style scoped lang="scss">
@use '../../../../../../../packages/tokens/scss/prefix' as *;

.button-intents, .button-examples {
  display: grid;
  gap: var(--#{$prefix}-sizing-spacing-4);
  grid-template-columns: repeat(auto-fit, minmax(min(100%, max(144px, 30%)), 1fr));
}
.button-intents {
  margin-bottom: var(--#{$prefix}-sizing-spacing-8);
}
.button-examples {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, max(168px, 45%)), 1fr));
}
</style>
