import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fireEvent, fn, within, waitFor } from 'storybook/test'
import { ref, watch } from 'vue'
import ColorInput from './ColorInput.vue'
type FieldArgs = InstanceType<typeof ColorInput>['$props'] & {
  disabled?: boolean
  readonly?: boolean
  invalid?: boolean
}
const meta = {
  title: 'Components/Forms/ColorInput',
  component: ColorInput,
  parameters: {
    docs: {
      description: {
        component:
          'Hex color text field with the shared HLS/RGB color picker. Supply a localized pickerLabel. default and plain change the supported treatment; readonly and disabled also disable the picker. Invalid hex text remains editable.',
      },
    },
  },
  args: {
    'onUpdate:modelValue': fn(),
    modelValue: '#00c951',
    pickerLabel: 'Choose color',
    variant: 'default',
  },
  argTypes: {
    size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] },
    disabled: { control: 'boolean', description: 'Forwarded native disabled attribute.' },
    readonly: { control: 'boolean', description: 'Forwarded native readonly attribute.' },
    invalid: { control: 'boolean', description: 'Forwarded Input validation state.' },
  },
  render: (args) => ({
    components: { ColorInput },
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
      '<ColorInput v-bind="args" v-model="value" aria-label="ColorInput" /><output>{{ value }}</output>',
  }),
} as Meta<FieldArgs>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  play: async ({ canvas, userEvent, args }) => {
    const input = canvas.getByRole('textbox', { name: 'ColorInput' })
    await userEvent.clear(input)
    await userEvent.type(input, '#4238fe')
    await expect(input).toHaveValue('#4238fe')
    await expect(args['onUpdate:modelValue']).toHaveBeenLastCalledWith('#4238fe')
  },
}
export const Plain: Story = { args: { variant: 'plain' } }
export const Disabled: Story = { args: { disabled: true } }
export const ReadOnly: Story = { args: { readonly: true } }
export const PickerIntegration: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    const trigger = canvas.getByRole('button', { name: 'Choose color' });
    await userEvent.click(trigger);
    const body = within(canvasElement.ownerDocument.body);
    const input = await body.findByRole('textbox', { name: 'Hex color' });
    await userEvent.click(input);
    await fireEvent.input(input, { target: { value: '#123abc' } });
    await expect(canvas.getByRole('textbox', { name: 'ColorInput' })).toHaveValue('#123abc');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(trigger).toHaveFocus());
  },
}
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
