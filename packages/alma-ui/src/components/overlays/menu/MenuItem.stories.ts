import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import DashedCircleOutline300 from 'alma-icons/vue/icons/DashedCircleOutline300'
import MenuItem from './MenuItem.vue'

type MenuItemArgs = InstanceType<typeof MenuItem>['$props'] & { onClick?: (event: MouseEvent) => void }

const meta = {
  title: 'Components/Overlays/MenuItem',
  component: MenuItem,
  decorators: [() => ({ template: '<div style="inline-size: min(100%, 240px)"><story /></div>' })],
  args: { label: 'HLS', onClick: fn() },
  parameters: {
    docs: {
      description: {
        component: 'A reusable row for an action or an option. Menu and Select supply the list semantics and keyboard navigation. In a free-form Popover, render it as a button.',
      },
    },
  },
} satisfies Meta<MenuItemArgs>

export default meta
type Story = StoryObj<MenuItemArgs>

export const Default: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'HLS' }))
    await expect(args.onClick).toHaveBeenCalledOnce()
  },
}

export const Active: Story = {
  args: { active: true, selected: true },
  render: args => ({
    components: { MenuItem, DashedCircleOutline300 },
    setup: () => ({ args }),
    template: '<MenuItem v-bind="args"><template #leading><DashedCircleOutline300 :size="16" decorative /></template></MenuItem>',
  }),
}

export const Disabled: Story = {
  args: { disabled: true, label: 'RGB surface' },
}
