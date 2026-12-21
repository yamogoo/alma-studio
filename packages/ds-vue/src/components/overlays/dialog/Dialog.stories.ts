import { ref, watch } from 'vue'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import Dialog from './Dialog.vue'
import Button from '../../actions/button/Button.vue'
const meta = {
  id: 'alma-dialog',
  title: 'Components/Overlays/Dialog',
  component: Dialog,
  args: {
    title: 'Learning tracks',
    description: 'Use Tab to move focus; Escape to close.',
    open: false,
  },
} satisfies Meta<typeof Dialog>
export default meta
export const Interactive: StoryObj<typeof meta> = {
  render: (args) => ({
    components: { Dialog, Button },
    setup() {
      const open = ref(args.open)
      watch(
        () => args.open,
        (value) => {
          open.value = value
        },
      )
      return { args, open }
    },
    template:
      '<Dialog v-bind="args" v-model:open="open"><template #trigger><Button>Open dialog</Button></template><p>Focus returns to the trigger when dismissed.</p></Dialog>',
  }),
}
export const Opened: StoryObj<typeof meta> = {
  ...Interactive,
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Open dialog' }))
    const body = within(canvasElement.ownerDocument.body)
    await waitFor(() => expect(body.getByRole('dialog', { name: 'Learning tracks' })).toBeVisible())
  },
}
export const KeyboardDismissal: StoryObj<typeof meta> = {
  ...Interactive,
  play: async ({ canvas, canvasElement, userEvent }) => {
    const trigger = canvas.getByRole('button', { name: 'Open dialog' })
    await userEvent.click(trigger)
    const body = within(canvasElement.ownerDocument.body)
    const dialog = await body.findByRole('dialog', { name: 'Learning tracks' })
    await waitFor(() => expect(dialog).toBeVisible())
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(dialog).not.toBeInTheDocument())
    await waitFor(() => expect(trigger).toHaveFocus())
  },
}
