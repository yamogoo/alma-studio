import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref, watch } from 'vue'
import { expect, fn } from 'storybook/test'
import LocaleSelector from './LocaleSelector.vue'

const meta = {
  title: 'Components/Forms/LocaleSelector',
  component: LocaleSelector,
  args: {
    modelValue: 'en',
    label: 'Language',
    compact: false,
    options: [
      { value: 'en', label: 'English', shortLabel: 'En' },
      { value: 'fr', label: 'Français', shortLabel: 'Fr' },
    ],
    'onUpdate:modelValue': fn(),
  },
  parameters: {
    docs: {
      description: {
        component:
          'Native language selection with host-supplied options. Emits changes; the host owns persistence, translations and navigation.',
      },
    },
  },
  render: (args) => ({
    components: { LocaleSelector },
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
    template: '<LocaleSelector v-bind="args" v-model="value" />',
  }),
} satisfies Meta<typeof LocaleSelector>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const select = canvasElement.querySelector('select')!
    select.value = 'fr'
    select.dispatchEvent(new Event('change', { bubbles: true }))
    await expect(args['onUpdate:modelValue']).toHaveBeenCalledWith('fr')
  },
}
export const Compact: Story = { args: { compact: true } }
export const French: Story = { args: { modelValue: 'fr', label: 'Langue' } }
