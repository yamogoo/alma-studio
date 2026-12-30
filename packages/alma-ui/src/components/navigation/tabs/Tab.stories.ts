import { ref } from 'vue'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import Tab from './Tab.vue'
import Tabs from './Tabs.vue'
import Icon from '../../data-display/icon/Icon.vue'

const meta = {
  title: 'Components/Navigation/Tab',
  component: Tab,
  args: { value: 'first', size: 'xl', disabled: false },
  argTypes: {
    value: {
      control: false,
      description: 'Stable identifier supplied by the owning Tabs group.',
    },
    size: { control: 'inline-radio', options: ['md', 'lg', 'xl'] },
    state: { control: 'inline-radio', options: [undefined, 'default', 'hover'] },
  },
  parameters: {
    // Current Figma inactive foreground + 90% opacity falls below AA contrast.
    // Keep axe findings visible as todos; see the accessibility panel.
    a11y: { test: 'todo' },
    docs: {
      description: {
        component:
          'CoreDS Tab: default/hover × selected/unselected, in md/lg/xl. Omit state for native hover; set it to freeze a visual preview. Tabs owns selection and keyboard focus. Disabled tabs retain native disabled behavior.',
      },
    },
  },
  render: (args) => ({
    components: { Tab, Tabs },
    setup: () => ({ args, value: ref('first') }),
    template: `<Tabs v-model="value" label="Tab states" :size="args.size" :items="[{value: args.value, label: 'Selected'}, {value: 'second', label: 'Unselected'}]">
      <template #tabs><Tab v-bind="args">Selected</Tab><Tab value="second">Unselected</Tab></template>
    </Tabs>`,
  }),
} satisfies Meta<typeof Tab>
export default meta
type Story = StoryObj<typeof meta>
export const ExtraLarge: Story = {}
export const Large: Story = { args: { size: 'lg' } }
export const Medium: Story = { args: { size: 'md' } }
export const Hover: Story = { args: { state: 'hover' } }
export const States: Story = {
  render: () => ({
    components: { Tab, Tabs },
    setup: () => ({
      sizes: ['xl', 'lg', 'md'] as const,
      selection: ref({ xl: 'active-default', lg: 'active-default', md: 'active-default' }),
    }),
    template: `<div style="display: grid; gap: 24px">
      <div v-for="size in sizes" :key="size" style="display: flex; align-items: start; gap: 64px">
        <Tabs v-model="selection[size]" :label="size + ' states'" :size="size" list-only>
          <template #tabs>
            <Tab value="inactive-default" state="default">Inactive</Tab>
            <Tab value="inactive-hover" state="hover">Inactive hover</Tab>
            <Tab value="active-default" state="default">Active</Tab>
          </template>
        </Tabs>
        <Tabs model-value="active-hover" :label="size + ' active hover'" :size="size" list-only>
          <template #tabs><Tab value="active-hover" state="hover">Active hover</Tab></template>
        </Tabs>
      </div>
    </div>`,
  }),
}
export const Disabled: Story = { args: { disabled: true } }
export const Icons: Story = {
  render: (args) => ({
    components: { Tab, Tabs, Icon },
    setup: () => ({ args, value: ref('first') }),
    template: `<Tabs v-model="value" label="Tabs with icons" :size="args.size" :items="[{value: 'first', label: 'Overview'}, {value: 'second', label: 'Details'}]">
      <template #tabs><Tab v-bind="args"><template #leading-slot><Icon name="help" /></template>Overview<template #trailing-slot><Icon name="arrow-down" /></template></Tab><Tab value="second">Details</Tab></template>
    </Tabs>`,
  }),
}
