import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import { ref } from 'vue'
import Button from '../../actions/button/Button.vue'
import MenuItem from '../menu/MenuItem.vue'
import Popover from './Popover.vue'

const meta = {
  title: 'Components/Overlays/Popover',
  component: Popover,
  args: { title: 'Color surface', size: 'sm' },
  parameters: {
    docs: {
      description: {
        component: 'A floating surface anchored to a trigger. Its default slot accepts controls, text or MenuItem buttons. Use Menu for a list of actions with arrow-key navigation.',
      },
    },
  },
  render: args => ({
    components: { Button, MenuItem, Popover },
    setup: () => ({ args, selected: ref('HLS'), surfaces: ['HLS', 'RGB surface'] }),
    template: `
      <div style="min-block-size: 164px">
        <Popover v-bind="args">
          <template #trigger><Button size="md">{{ selected }}</Button></template>
          <template #default="{ close }">
            <MenuItem v-for="surface in surfaces" :key="surface" :label="surface" :selected="surface === selected"
              @click="selected = surface; close()" />
          </template>
        </Popover>
      </div>`,
  }),
} satisfies Meta<typeof Popover>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    const trigger = canvas.getByRole('button', { name: 'HLS' })
    await userEvent.click(trigger)
    const body = within(canvasElement.ownerDocument.body)
    const popover = await body.findByRole('dialog', { name: 'Color surface' })
    const hls = within(popover).getByRole('button', { name: 'HLS' })
    await expect(hls).toHaveAttribute('aria-pressed', 'true')
    await expect(trigger).toHaveFocus()
    await userEvent.tab()
    await waitFor(() => expect(hls).toHaveFocus())
    await userEvent.click(within(popover).getByRole('button', { name: 'RGB surface' }))
    await waitFor(() => expect(popover).not.toBeInTheDocument())
    await expect(canvas.getByRole('button', { name: 'RGB surface' })).toBeVisible()
  },
}
