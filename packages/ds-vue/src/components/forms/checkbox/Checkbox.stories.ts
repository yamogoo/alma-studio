import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref, watch } from 'vue'
import { expect, fn } from 'storybook/test'
import Checkbox from './Checkbox.vue'

const meta = {
  id: 'alma-checkbox',
  title: 'Components/Actions/Checkbox',
  component: Checkbox,
  args: { 'aria-label': 'Checkbox', 'onUpdate:modelValue': fn() },
  argTypes: {
    size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] },
    tone: { control: 'inline-radio', options: ['primary', 'secondary'] },
  },
  render: (args) => ({
    components: { Checkbox },
    setup() {
      const value = ref(args.modelValue ?? args.defaultValue ?? false)
      watch(
        () => [args.modelValue, args.defaultValue],
        () => {
          value.value = args.modelValue ?? args.defaultValue ?? false
        },
      )
      return { args, value }
    },
    template: '<Checkbox v-bind="args" v-model="value" />',
  }),
  parameters: {
    docs: {
      description: {
        component:
          'Native checkbox with CoreDS size and tone variants. Use v-model for controlled state or defaultValue for an uncontrolled initial value. Provide a visible label or aria-label; name, value and required participate in native forms.',
      },
    },
    design: {
      type: 'figma',
      url: 'https://www.figma.com/design/kK2aPhBCSrX3cYnON2JwS8/Core-DS?node-id=18-13701',
    },
  },
} as Meta<typeof Checkbox>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  play: async ({ canvas, userEvent, args }) => {
    const checkbox = canvas.getByRole('checkbox', { name: 'Checkbox' })
    await userEvent.click(checkbox)
    await expect(checkbox).toBeChecked()
    await expect(args['onUpdate:modelValue']).toHaveBeenCalledWith(true)
    await userEvent.keyboard(' ')
    await expect(checkbox).not.toBeChecked()
  },
}
export const Checked: Story = { args: { defaultValue: true } }
export const Disabled: Story = { args: { disabled: true, defaultValue: true } }
export const Focused: Story = {
  play: ({ canvasElement }) => canvasElement.querySelector('input')?.focus(),
}
export const FigmaMatrix: Story = {
  render: () => ({
    components: { Checkbox },
    setup: () => ({ sizes: ['sm', 'md', 'lg'], tones: ['primary', 'secondary'] }),
    template: `<div style="display:grid;gap:20px;width:76px;padding:20px;box-sizing:content-box;background:#000">
      <template v-for="tone in tones" :key="tone">
        <div v-for="size in sizes" :key="size" style="display:grid;grid-template-columns:28px 28px;gap:20px;align-items:center">
          <Checkbox :size="size" :tone="tone" :aria-label="tone + ' ' + size + ' unchecked'" />
          <Checkbox :size="size" :tone="tone" :default-value="true" :aria-label="tone + ' ' + size + ' checked'" />
        </div>
      </template>
    </div>`,
  }),
}
export const Form: Story = {
  render: () => ({
    components: { Checkbox },
    setup: () => ({ checked: ref(false), submitted: ref(false) }),
    template: `<form style="display:grid;gap:16px" @submit.prevent="submitted = true">
      <label><Checkbox v-model="checked" name="consent" value="yes" required /> I agree</label>
      <output>Checked: {{ checked }}</output>
      <button type="submit">Submit</button>
      <p v-if="submitted" role="status">Submitted locally.</p>
    </form>`,
  }),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('checkbox', { name: 'I agree' }))
    await userEvent.click(canvas.getByRole('button', { name: 'Submit' }))
    await expect(canvas.getByText('Submitted locally.')).toBeVisible()
  },
}
