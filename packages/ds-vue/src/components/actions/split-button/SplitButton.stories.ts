import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn, within } from 'storybook/test'
import { ref } from 'vue'
import source from '../../../contracts/button.json'
import SplitButton from './SplitButton.vue'

const meta = {
  title: 'Components/Actions/SplitButton',
  component: SplitButton,
  argTypes: {
    prominence: { control: 'inline-radio', options: source.axes.prominence },
    separatorTone: { control: 'inline-radio', options: ['darker', 'lighter'] },
    radiusStrategy: { control: 'inline-radio', options: ['system', 'full', 'harmonic'] },
  },
  args: {
    label: 'Export',
    items: [{ value: 'css', label: 'Export CSS' }, { value: 'json', label: 'Export JSON' }],
    onClick: fn(),
    onSelect: fn(),
  },
  render: args => ({
    components: { SplitButton },
    setup: () => ({ args, selection: ref<string | number | null>(null) }),
    template: '<SplitButton v-bind="args" v-model:selected-value="selection" />',
  }),
} satisfies Meta<typeof SplitButton>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Options for Export' }))
    await userEvent.click(await within(canvasElement.ownerDocument.body).findByRole('menuitem', { name: 'Export CSS' }))
    await expect(args.onSelect).toHaveBeenCalledWith({ value: 'css', label: 'Export CSS' })
    await expect(args.onClick).not.toHaveBeenCalled()
    await userEvent.click(canvas.getByRole('button', { name: 'Export CSS' }))
    await expect(args.onClick).toHaveBeenCalledOnce()
  },
}

export const LighterSeparator: Story = { args: { intent: 'success', separatorTone: 'lighter' } }
export const FullRadius: Story = { args: { radiusStrategy: 'full' } }
