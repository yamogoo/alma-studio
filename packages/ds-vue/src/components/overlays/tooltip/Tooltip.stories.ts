import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, within } from 'storybook/test'
import { Button } from '../../../index'
import Tooltip from './Tooltip.vue'
const meta = {
  id: '02-coreds-overlays-almatooltip',
  title: 'Components/Overlays/Tooltip',
  component: Tooltip,
  parameters: {
    docs: {
      description: {
        component:
          'Supplementary help for an already named control. Supply a single trigger in the default slot and text or the content slot. Hover/focus opens it; optional openOnClick supports explicit toggling. Content teleports to body.',
      },
    },
  },
  args: { text: 'Keyboard accessible help', placement: 'top', openOnClick: true },
  render: (args) => ({
    components: { Tooltip, Button },
    setup() {
      return { args }
    },
    template: '<Tooltip v-bind="args"><Button>Help</Button></Tooltip>',
  }),
} as Meta<typeof Tooltip>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Small: Story = { args: { size: 'sm', open: true } }
export const Bottom: Story = { args: { placement: 'bottom' } }
export const Opened: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Help' }))
    const body = within(canvasElement.ownerDocument.body)
    await expect(await body.findByRole('tooltip')).toHaveTextContent('Keyboard accessible help')
  },
}
