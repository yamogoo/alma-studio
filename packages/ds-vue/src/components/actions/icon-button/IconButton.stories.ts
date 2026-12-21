import { metric } from '../../../storybook/metric'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import { expect, fn } from 'storybook/test'
import IconButton, { type IconButtonSize } from './IconButton.vue'
import buttonContract from '../../../contracts/button.json'
const sizes = ['xs', ...buttonContract.axes.size] as IconButtonSize[]
type IconButtonArgs = InstanceType<typeof IconButton>['$props'] & {
  onClick?: (event: MouseEvent) => void
}
const meta = {
  id: '02-coreds-actions-almaiconbutton',
  title: 'Components/Actions/IconButton',
  component: IconButton,
  parameters: {
    docs: {
      description: {
        component:
          'Icon-only native action button. Sizes sm through xl use the matching Button height for both dimensions. Use xs for compact actions in an Input slot. A localized label is required for its accessible name; pressed exposes a toggle state.',
      },
    },
  },
  argTypes: {
    size: { control: 'inline-radio', options: sizes },
  },
  args: { name: 'play', label: 'Play', size: 'md', disabled: false, pressed: false, onClick: fn() },
  render: (args) => ({
    components: { IconButton },
    setup() {
      return { args }
    },
    template: '<IconButton v-bind="args" />',
  }),
} satisfies Meta<IconButtonArgs>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Play' }))
    await expect(args.onClick).toHaveBeenCalledOnce()
  },
}
export const Sizes: Story = {
  render: (args) => ({
    components: { IconButton },
    setup: () => ({ args, sizes }),
    template: `<div style="display:flex;align-items:end;gap:12px;flex-wrap:wrap">
      <div v-for="size in sizes" :key="size" style="display:grid;justify-items:center;gap:4px">
        <IconButton v-bind="args" :size="size" :label="args.label + ' ' + size" />
        <span>{{ size }}</span>
      </div>
    </div>`,
  }),
  play: async ({ canvas, args }) => {
    const sides = { xs: 'min(var($size-4), calc(var($archetype-control-md-height) / 2 - var($spacing-2)))',
      sm: 'var($archetype-control-sm-height)', md: 'var($archetype-control-md-height)',
      lg: 'var($archetype-control-lg-height)', xl: 'var($size-9)' }
    for (const size of sizes) {
      const button = canvas.getByRole('button', { name: args.label + ' ' + size })
      const { width, height } = button.getBoundingClientRect()
      await expect(width).toBe(metric(button, sides[size]))
      await expect(height).toBe(metric(button, sides[size]))
      const glyph = button.querySelector<SVGElement>(`.${dsPrefix}-icon-button__glyph`)!
      const glyphSize = size === 'xs' ? 10 : size === 'xl' ? 18 : 16
      const glyphBounds = glyph.getBoundingClientRect()
      await expect(glyphBounds.width).toBe(glyphSize)
      await expect(glyphBounds.height).toBe(glyphSize)
    }
  },
}
export const Disabled: Story = { args: { disabled: true } }
export const Pressed: Story = { args: { pressed: true } }
