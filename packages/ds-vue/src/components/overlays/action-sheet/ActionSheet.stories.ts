import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor } from 'storybook/test'
import { ref, watch } from 'vue'
import { Button } from '../../../index'
import ActionSheet from './ActionSheet.vue'
const meta = {
  title: 'Components/Overlays/ActionSheet',
  component: ActionSheet,
  parameters: {
    docs: {
      description: {
        component:
          'Non-modal contextual panel controlled through v-model:open. The host supplies its opening control and content. Escape and the close control dismiss the sheet; closeLabel is localized and returnFocus can select the focus restoration target.',
      },
    },
  },
  args: { title: 'Actions', open: false },
  render: (args) => ({
    components: { ActionSheet, Button },
    setup() {
      const open = ref(args.open)
      watch(
        () => args.open,
        (v) => {
          open.value = v
        },
      )
      return { args, open }
    },
    template:
      '<section style="position:relative;min-height:360px"><Button @click="open = true">Open sheet</Button><ActionSheet v-bind="args" v-model:open="open"><p>Escape closes this panel.</p><Button @click="open = false">Done</Button></ActionSheet></section>',
  }),
} as Meta<typeof ActionSheet>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Opened: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Open sheet' }))
    await expect(await canvas.findByRole('dialog', { name: 'Actions' })).toBeVisible()
  },
}
export const KeyboardDismissal: Story = {
  play: async ({ canvas, userEvent }) => {
    const trigger = canvas.getByRole('button', { name: 'Open sheet' })
    await userEvent.click(trigger)
    const sheet = await canvas.findByRole('dialog', { name: 'Actions' })
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(sheet).not.toBeInTheDocument())
    await expect(trigger).toHaveFocus()
  },
}
