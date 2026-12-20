<script setup lang="ts">
import { dsPrefix } from '@alma-tokens/tokens/prefix'

import { computed, inject, ref, useAttrs } from 'vue'
import { Select, createListCollection } from '@ark-ui/vue/select'
import { Combobox } from '@ark-ui/vue/combobox'
import Icon from '../../data-display/icon/Icon.vue'
import { useOverlayNavigation } from '../../../composables/useOverlayNavigation'
import MenuItem from '../../overlays/menu/MenuItem.vue'
import { fieldLabelKey } from '../../layout/field/context'
import Separator from '../../layout/separator/Separator.vue'
import { useScopedTeleport } from '../../../composables/useScopedTeleport'

const teleportTarget = useScopedTeleport()
export interface SelectOption { label: string; value: string; disabled?: boolean; hidden?: boolean; dividerBefore?: boolean }
export type SelectRadiusStrategy = 'system' | 'large'
const model = defineModel<string>({ required: true })
const { navigationInput, navigationListeners } = useOverlayNavigation()
const props = withDefaults(defineProps<{
  items: readonly SelectOption[]
  label?: string
  disabled?: boolean
  searchable?: boolean
  creatable?: boolean
  searchPlaceholder?: string
  contentClass?: string
  radiusStrategy?: SelectRadiusStrategy
}>(), { radiusStrategy: 'large' })
const emit = defineEmits<{open: []; close: []}>()
const attrs = useAttrs(), fieldLabel = inject(fieldLabelKey, undefined)
const label = computed(() => props.label ?? String(attrs['aria-label'] ?? fieldLabel?.value ?? 'Select option'))
const query = ref('')
const visible = computed(() => props.items.filter(item => !item.hidden && (!props.searchable || item.label.toLowerCase().includes(query.value.toLowerCase()))))
const collection = computed(() => createListCollection({items: [...props.items]}))
const filtered = computed(() => createListCollection({items: [...visible.value, ...(props.creatable && query.value.trim() && !props.items.some(i => i.value === query.value.trim()) ? [{value:query.value.trim(),label:query.value.trim()}] : [])]}))
const selected = computed(() => props.items.find(item => item.value === model.value))
function opened(value: boolean) {
  if (value) {
    emit('open')
  } else {
    query.value = ''
    navigationInput.value = undefined
    emit('close')
  }
}
</script>
<template>
  <Combobox.Root v-if="searchable" :collection="filtered" :model-value="[model]" :disabled="disabled" :class="`${dsPrefix}-select`" @update:model-value="model=$event[0]??model" @input-value-change="query=$event.inputValue" @open-change="opened($event.open)">
    <Combobox.Label :class="`${dsPrefix}-select__label`">{{label}}</Combobox.Label>
    <Combobox.Control v-bind="navigationListeners" :class="`${dsPrefix}-select__trigger`" :data-radius-strategy="radiusStrategy"><Combobox.Input :class="`${dsPrefix}-select__search-input`" :placeholder="searchPlaceholder" :aria-label="label"/><Combobox.Trigger :aria-label="'Show '+label"><Icon name="arrow-down" :size="8"/></Combobox.Trigger></Combobox.Control>
    <Teleport :to="teleportTarget">
      <Combobox.Positioner :class="`${dsPrefix}-select__positioner`">
        <Combobox.Content
          v-bind="navigationListeners" :class="[`${dsPrefix}-select__content ${dsPrefix}-popover-surface`, contentClass]"
           :data-navigation-input="navigationInput" data-searchable
        >
          <Combobox.Item v-for="item in filtered.items" :key="item.value" :item="item" as-child>
            <MenuItem as="div" :class="`${dsPrefix}-select__item`" :selected="item.value === model">
              <Combobox.ItemText>{{ item.label }}</Combobox.ItemText>
              <template #trailing><Combobox.ItemIndicator><Icon name="check" /></Combobox.ItemIndicator></template>
            </MenuItem>
          </Combobox.Item>
          <p v-if="!filtered.items.length">No matches</p>
        </Combobox.Content>
      </Combobox.Positioner>
    </Teleport>
  </Combobox.Root>
  <Select.Root v-else :collection="collection" :model-value="[model]" :disabled="disabled" :class="`${dsPrefix}-select`" @update:model-value="model=$event[0]??model" @open-change="opened($event.open)">
    <Select.Label :class="`${dsPrefix}-select__label`">{{ label }}</Select.Label>
    <Select.Control><Select.Trigger v-bind="navigationListeners" :class="`${dsPrefix}-select__trigger`" :data-radius-strategy="radiusStrategy" :aria-label="label"><span v-if="$slots['trigger-leading']" :class="`${dsPrefix}-select__leading`"><slot name="trigger-leading" :option="selected"/></span><Select.ValueText/><Select.Indicator><Icon name="arrow-down" :size="8"/></Select.Indicator></Select.Trigger></Select.Control>
    <Teleport :to="teleportTarget">
      <Select.Positioner :class="`${dsPrefix}-select__positioner`">
        <Select.Content
          v-bind="navigationListeners" :class="[`${dsPrefix}-select__content ${dsPrefix}-popover-surface`, contentClass]"
           :data-navigation-input="navigationInput"
        >
          <div v-if="$slots['menu-top']" :class="`${dsPrefix}-select__menu-top`" @keydown.stop><slot name="menu-top" /></div>
          <template v-for="item in visible" :key="item.value">
            <Separator v-if="item.dividerBefore" aria-hidden="true" />
            <Select.Item :item="item" as-child>
              <MenuItem as="div" :class="`${dsPrefix}-select__item`" :selected="item.value === model">
                <template v-if="$slots['option-leading']" #leading>
                  <span :class="`${dsPrefix}-select__leading`"><slot name="option-leading" :option="item" /></span>
                </template>
                <Select.ItemText>{{ item.label }}</Select.ItemText>
                <template #trailing>
                  <slot name="option-trailing" :option="item" />
                  <Select.ItemIndicator><Icon name="check" /></Select.ItemIndicator>
                </template>
              </MenuItem>
            </Select.Item>
          </template>
        </Select.Content>
      </Select.Positioner>
    </Teleport>
    <Select.HiddenSelect/>
  </Select.Root>
</template>
<style lang="scss">
@use "../../../../../tokens/scss/prefix" as *;

.#{$prefix}-select {
  min-width: 0;
}

.#{$prefix}-select__label {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}

.#{$prefix}-select__trigger {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  height: 28px;
  padding: 4px 8px;
  border: 0;
  border-radius: var(--#{$prefix}-sizing-radius-3);
  color: var(--#{$prefix}-color-text-primary-fg);
  background: var(
    --#{$prefix}-color-surface-neutral-solid-low-default-bg
  );
  font-family: var(--#{$prefix}-typography-label-md-fontfamily);
  font-size: var(--#{$prefix}-typography-label-md-fontsize);
  font-weight: var(--#{$prefix}-typography-label-md-fontweight);
  line-height: var(--#{$prefix}-typography-label-md-lineheight);
  letter-spacing: var(--#{$prefix}-typography-label-md-letterspacing);
  cursor: pointer;
  white-space: nowrap;
}

.#{$prefix}-select__trigger[data-radius-strategy='system'] {
  border-radius: var(--#{$prefix}-sizing-radius-2);
}

.#{$prefix}-select__trigger:focus-visible {
  outline: 2px solid var(--#{$prefix}-color-accessibility-focusring-border);
  outline-offset: 2px;
}

.#{$prefix}-select__content.#{$prefix}-popover-surface {
  --#{$prefix}-popover-padding-block: var(--#{$prefix}-sizing-spacing-2);
  --#{$prefix}-popover-padding-inline: var(--#{$prefix}-sizing-spacing-2);
  --#{$prefix}-popover-min-radius: var(--#{$prefix}-sizing-archetype-popover-sm-radius);
}
</style>
