import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import { expect } from 'storybook/test'
import RadioButton from './RadioButton.vue'
import RadioGroup from '../../forms/radio-group/RadioGroup.vue'

const meta = {
  title: 'Components/Actions/RadioButton',
  component: RadioButton,
  args: { value: 'grid', label: 'Grid', disabled: false },
  argTypes: { value: { control: false } },
  render: (args) => ({
    components: { RadioButton, RadioGroup },
    setup: () => ({ args, selected: ref<string | null>('grid') }),
    template: `
      <RadioGroup v-model="selected" label="View layout">
        <RadioButton v-bind="args" />
        <RadioButton value="list" label="List" />
        <RadioButton value="locked" label="Unavailable" disabled />
      </RadioGroup>
    `,
  }),
} satisfies Meta<typeof RadioButton>
export default meta

type Story = StoryObj<typeof meta>
export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    const grid = canvas.getByRole('radio', { name: 'Grid' })
    const list = canvas.getByRole('radio', { name: 'List' })
    await expect(grid).toBeChecked()
    await userEvent.click(list)
    await expect(list).toBeChecked()
    await expect(grid).not.toBeChecked()
    await expect(canvas.getByRole('radio', { name: 'Unavailable' })).toBeDisabled()
  },
}
