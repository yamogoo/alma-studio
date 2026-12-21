import { metric } from '../../../storybook/metric'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn, within } from 'storybook/test'
import { ref, watch } from 'vue'
import Select from './Select.vue'
const meta = {
  id: '02-coreds-forms-almaselect',
  title: 'Components/Forms/Select',
  component: Select,
  parameters: {
    docs: {
      description: {
        component:
          'Single-value select with host-supplied label/value items and a required accessible label. v-model stores a string value. The menu teleports to body; Ark owns keyboard navigation, focus and disabled semantics.',
      },
    },
  },
  argTypes: {
    radiusStrategy: { control: 'inline-radio', options: ['system', 'large', 'full', 'harmonic'] },
  },
  args: {
    'onUpdate:modelValue': fn(),
    modelValue: 'en',
    label: 'Language',
    items: [
      { label: 'English', value: 'en' },
      { label: 'Français', value: 'fr' },
    ],
    disabled: false,
  },
  render: (args) => ({
    components: { Select },
    setup() {
      const value = ref(args.modelValue)
      watch(
        () => args.modelValue,
        (v) => {
          value.value = v
        },
      )
      return { args, value }
    },
    template: '<Select v-bind="args" v-model="value" /><output>{{ value }}</output>',
  }),
} as Meta<typeof Select>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    const trigger = canvas.getByRole('combobox', { name: 'Language' })
    await expect(trigger).toHaveStyle({ borderRadius: metric(trigger, 'var($radius-control)') + 'px' })
    const assertCentered = async (container: HTMLElement) => {
      const bounds = container.getBoundingClientRect()
      const icon = container.querySelector(`.${dsPrefix}-select__indicator svg`)!.getBoundingClientRect()
      await expect(Math.abs(icon.y + icon.height / 2 - bounds.y - bounds.height / 2)).toBeLessThan(0.5)
    }
    await assertCentered(trigger)
    await userEvent.click(trigger)
    const body = within(canvasElement.ownerDocument.body)
    await assertCentered(await body.findByRole('option', { name: 'English' }))
    await userEvent.click(await body.findByRole('option', { name: 'Français' }))
    await expect(canvas.getByRole('status')).toHaveTextContent('fr')
  },
}
export const SystemRadius: Story = {
  args: { radiusStrategy: 'system' },
  play: async ({ canvas, args }) => {
    const trigger = canvas.getByRole('combobox', { name: 'Language' }).closest(`.${dsPrefix}-select__trigger`)
    await expect(trigger).toHaveAttribute('data-radius-strategy', args.radiusStrategy)
    await expect(trigger).toHaveStyle({ borderRadius: metric(trigger!, 'var($radius-control)') + 'px' })
  },
}
export const Disabled: Story = { args: { disabled: true } }
export const Empty: Story = { args: { modelValue: '' } }
