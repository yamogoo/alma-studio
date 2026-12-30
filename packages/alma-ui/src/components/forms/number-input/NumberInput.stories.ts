import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import { ref, watch } from 'vue'
import NumberInput from './NumberInput.vue'
type FieldArgs = InstanceType<typeof NumberInput>['$props'] & {
  disabled?: boolean
  readonly?: boolean
  invalid?: boolean
  min?: number
  max?: number
  step?: number
}
const meta = {
  title: 'Components/Forms/NumberInput',
  component: NumberInput,
  parameters: {
    docs: {
      description: {
        component:
          'Native number field with Alma step buttons. v-model emits a number or an empty string. The buttons respect min, max and step, and step="any" uses increments of one. Browser validity remains available to forms.',
      },
    },
  },
  args: { 'onUpdate:modelValue': fn(), modelValue: 1 },
  argTypes: {
    size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] },
    disabled: { control: 'boolean', description: 'Forwarded native disabled attribute.' },
    readonly: { control: 'boolean', description: 'Forwarded native readonly attribute.' },
    invalid: { control: 'boolean', description: 'Forwarded Input validation state.' },
  },
  render: (args) => ({
    components: { NumberInput },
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
    template:
      '<NumberInput v-bind="args" v-model="value" aria-label="NumberInput" /><output>{{ value }}</output>',
  }),
} as Meta<FieldArgs>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  play: async ({ canvas, userEvent, args }) => {
    const input = canvas.getByRole('spinbutton', { name: 'NumberInput' })
    await userEvent.clear(input)
    await userEvent.type(input, '3')
    await expect(input).toHaveValue(3)
    await expect(args['onUpdate:modelValue']).toHaveBeenLastCalledWith(3)
    await userEvent.clear(input)
    await expect(args['onUpdate:modelValue']).toHaveBeenLastCalledWith('')
  },
}
export const Bounded: Story = {
  args: { modelValue: 2.5, min: 0, max: 3, step: 0.5 },
  play: async ({ canvas, userEvent, args }) => {
    const input = canvas.getByRole('spinbutton', { name: 'NumberInput' })
    const increase = canvas.getByRole('button', { name: 'Increase value' })
    const decrease = canvas.getByRole('button', { name: 'Decrease value' })
    await expect(increase).toBeEnabled()
    await expect(decrease).toBeEnabled()
    await userEvent.click(increase)
    await expect(input).toHaveValue(3)
    await expect(args['onUpdate:modelValue']).toHaveBeenLastCalledWith(3)
    await expect(increase).toBeDisabled()
    await userEvent.click(increase)
    await expect(input).toHaveValue(3)
    await userEvent.click(decrease)
    await expect(input).toHaveValue(2.5)
    await expect(increase).toBeEnabled()

    await userEvent.clear(input)
    await userEvent.type(input, '0')
    await expect(decrease).toBeDisabled()
    await userEvent.click(increase)
    await expect(input).toHaveValue(0.5)
    await expect(decrease).toBeEnabled()
  },
}
export const LastStepBelowMax: Story = {
  args: { modelValue: 4, min: 0, max: 5, step: 2 },
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole('spinbutton')
    const increase = canvas.getByRole('button', { name: 'Increase value' })
    const decrease = canvas.getByRole('button', { name: 'Decrease value' })
    await expect(increase).toBeDisabled()
    await userEvent.click(decrease)
    await expect(input).toHaveValue(2)
    await expect(increase).toBeEnabled()
    await expect(decrease).toBeEnabled()

    await userEvent.click(decrease)
    await expect(input).toHaveValue(0)
    await expect(decrease).toBeDisabled()
    await expect(increase).toBeEnabled()
    await userEvent.click(decrease)
    await expect(input).toHaveValue(0)

    await userEvent.click(increase)
    await expect(input).toHaveValue(2)
    await expect(decrease).toBeEnabled()
  },
}
export const Disabled: Story = { args: { disabled: true } }
export const ReadOnly: Story = { args: { readonly: true } }
export const Invalid: Story = {
  // Known token contrast issue; tracked in CoreDS accessibility documentation.
  parameters: {
    a11y: { test: 'todo' },
    docs: {
      description: {
        story: 'Current error foreground does not reach 4.5:1 on the light input surface.',
      },
    },
  },
  args: { invalid: true },
}
