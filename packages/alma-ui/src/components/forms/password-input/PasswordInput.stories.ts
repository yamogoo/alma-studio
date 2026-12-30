import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import { ref, watch } from 'vue'
import PasswordInput from './PasswordInput.vue'
type FieldArgs = InstanceType<typeof PasswordInput>['$props'] & {
  disabled?: boolean
  readonly?: boolean
  invalid?: boolean
}
const meta = {
  title: 'Components/Forms/PasswordInput',
  component: PasswordInput,
  parameters: {
    docs: {
      description: {
        component:
          'Password field with an accessible visibility toggle. Supply localized showLabel and hideLabel. Native field attributes are forwarded to Input; toggling visibility preserves the bound value.',
      },
    },
  },
  args: {
    'onUpdate:modelValue': fn(),
    modelValue: 'secret-value',
    showLabel: 'Show password',
    hideLabel: 'Hide password',
  },
  argTypes: {
    size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] },
    disabled: { control: 'boolean', description: 'Forwarded native disabled attribute.' },
    readonly: { control: 'boolean', description: 'Forwarded native readonly attribute.' },
    invalid: { control: 'boolean', description: 'Forwarded Input validation state.' },
  },
  render: (args) => ({
    components: { PasswordInput },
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
      '<PasswordInput v-bind="args" v-model="value" aria-label="PasswordInput" /><output>{{ value }}</output>',
  }),
} as Meta<FieldArgs>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByLabelText('PasswordInput')
    await expect(input).toHaveAttribute('type', 'password')
    await userEvent.click(canvas.getByRole('button', { name: 'Show password' }))
    await expect(input).toHaveAttribute('type', 'text')
    await expect(input).toHaveValue('secret-value')
    await userEvent.click(canvas.getByRole('button', { name: 'Hide password' }))
    await expect(input).toHaveAttribute('type', 'password')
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
