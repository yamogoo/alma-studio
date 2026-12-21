import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import { axes, builtins } from '../../../contracts/visual'
import Button from '../../actions/button/Button.vue'
import Group from './Group.vue'

const meta = {
  title: 'Components/Layout/Group',
  component: Group,
  args: { ...builtins.Group },
  argTypes: {
    orientation: { control: 'radio', options: axes.Group.orientation },
    gap: { control: 'radio', options: axes.Group.gap },
    widthStrategy: { control: 'radio', options: axes.Group.widthStrategy },
  },
  render: args => ({
    components: { Button, Group },
    setup: () => ({ args }),
    template: `<div style="inline-size: min(24rem, 85vw)">
      <Group v-bind="args" data-testid="group">
        <Button intent="neutral" treatment="subtle">Cancel</Button>
        <Button intent="accent">Save</Button>
      </Group>
    </div>`,
  }),
  play: async ({ args, canvas }) => {
    const group = canvas.getByTestId('group')
    const style = getComputedStyle(group)
    await expect(style.flexDirection).toBe(args.orientation === 'vertical' ? 'column' : 'row')
    await expect(style.gap).toBe(style.getPropertyValue(`--${dsPrefix}-sizing-archetype-view-${args.gap}-gap`).trim())
    const available = group.parentElement!.clientWidth
    if (args.widthStrategy === 'fill') await expect(group.clientWidth).toBe(available)
    else await expect(group.clientWidth).toBeLessThan(available)
  },
} satisfies Meta<typeof Group>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const CompactActions: Story = {
  args: { orientation: 'horizontal', gap: 'sm', widthStrategy: 'auto' },
}
