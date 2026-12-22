import { ref, watch } from 'vue'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import SegmentedControl from './SegmentedControl.vue'
const meta = {
  id: 'alma-segmentedcontrol',
  title: 'Components/Forms/SegmentedControl',
  component: SegmentedControl,
  parameters: {
    docs: {
      description: {
        component:
          'Mutually exclusive choices with radio-group semantics. v-model stores an item value; label names the group. Each item can be disabled. Arrow keys move between enabled choices, and the indicator follows the selected item.',
      },
    },
  },
  args: {
    'onUpdate:modelValue': fn(),
    modelValue: 'main',
    label: 'Challenge difficulty',
    size: 'lg',
    radiusStrategy: 'capsule',
    items: [
      { value: 'main', label: 'Main Track' },
      { value: 'easy', label: 'Easy' },
      { value: 'medium', label: 'Medium' },
      { value: 'hard', label: 'Hard' },
      { value: 'locked', label: 'Locked', disabled: true },
    ],
  },
  argTypes: {
    size: { control: 'select', options: ['sm', 'md', 'lg'] },
    orientation: { control: 'inline-radio', options: ['horizontal', 'vertical'] },
    widthStrategy: { control: 'inline-radio', options: ['auto', 'fill'] },
    disabled: { control: 'boolean' },
    radiusStrategy: {
      control: 'inline-radio',
      options: ['system', 'capsule', 'full', 'harmonic'],
      description: 'Capsule is the default. System uses radius-2 with corners inset for the items and indicator.',
    },
  },
} satisfies Meta<typeof SegmentedControl>
export default meta
export const Difficulty: StoryObj<typeof meta> = {
  render: (args) => ({
    components: { SegmentedControl },
    setup() {
      const value = ref(args.modelValue)
      watch(
        () => args.modelValue,
        (next) => {
          value.value = next
        },
      )
      return { args, value }
    },
    template: '<SegmentedControl v-bind="args" v-model="value" />',
  }),
  play: async ({ canvas, userEvent }) => {
    const easy = canvas.getByRole('radio', { name: 'Easy' })
    await userEvent.click(easy)
    await expect(easy).toBeChecked()
    await expect(canvas.getByRole('radio', { name: 'Locked' })).toBeDisabled()
    await userEvent.keyboard('{ArrowRight}')
    await expect(canvas.getByRole('radio', { name: 'Medium' })).toBeChecked()
  },
}
export const MediumSize: StoryObj<typeof meta> = { ...Difficulty, args: { size: 'md' } }
export const SystemRadius: StoryObj<typeof meta> = {
  ...Difficulty,
  args: { radiusStrategy: 'system' },
}

export const Compact: StoryObj<typeof meta> = {
  ...Difficulty,
  args: {
    size: 'sm', intent: 'accent', radiusStrategy: 'system', modelValue: 'light', label: 'Theme',
    items: [{ value: 'light', label: 'Light', icon: 'sun' }, { value: 'dark', label: 'Dark', icon: 'moon' }],
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('radio', { name: 'Dark' }))
    await expect(canvas.getByRole('radio', { name: 'Dark' })).toBeChecked()
  },
}
export const Vertical: StoryObj<typeof meta> = {
  ...Difficulty,
  args: { orientation: 'vertical', widthStrategy: 'fill' },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('radio', { name: 'Hard' }))
    await userEvent.keyboard('{ArrowDown}')
    await expect(canvas.getByRole('radio', { name: 'Main Track' })).toBeChecked()
  },
}
