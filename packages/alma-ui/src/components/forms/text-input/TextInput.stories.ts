import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import { ref, watch } from 'vue'
import TextInput from './TextInput.vue'
type FieldArgs = InstanceType<typeof TextInput>['$props'] & {
  disabled?: boolean
  readonly?: boolean
  invalid?: boolean
}
const meta = {
  title: 'Components/Forms/TextInput',
  component: TextInput,
  parameters: {
    docs: {
      description: {
        component:
          'Text field with a clear action. Use v-model, an accessible name and a localized clearLabel. Native disabled, readonly, invalid, placeholder and validation attributes are forwarded to the shared Input; the exposed handle provides focus, blur and select.',
      },
    },
  },
  args: { 'onUpdate:modelValue': fn(), modelValue: 'Quantum', clearLabel: 'Clear text' },
  argTypes: {
    size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] },
    disabled: { control: 'boolean', description: 'Forwarded native disabled attribute.' },
    readonly: { control: 'boolean', description: 'Forwarded native readonly attribute.' },
    invalid: { control: 'boolean', description: 'Forwarded Input validation state.' },
  },
  render: (args) => ({
    components: { TextInput },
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
      '<TextInput v-bind="args" v-model="value" aria-label="TextInput" /><output>{{ value }}</output>',
  }),
} as Meta<FieldArgs>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  play: async ({ canvas, userEvent, args }) => {
    const input = canvas.getByRole('textbox', { name: 'TextInput' })
    await userEvent.clear(input)
    await userEvent.type(input, 'Edited text')
    await expect(canvas.getByRole('status')).toHaveTextContent('Edited text')
    await userEvent.click(canvas.getByRole('button', { name: 'Clear text' }))
    await expect(input).toHaveValue('')
    await expect(input).toHaveFocus()
    await expect(args['onUpdate:modelValue']).toHaveBeenLastCalledWith('')
  },
}
export const Empty: Story = { args: { modelValue: '' } }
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
