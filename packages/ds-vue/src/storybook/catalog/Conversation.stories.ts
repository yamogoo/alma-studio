import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import { ref } from 'vue'
import { Attachment, Avatar, Bubble, Button, Marker, Message, MessageScroller, Trace } from '../../index'

const meta = { title: 'Components/Data Display/Conversation' } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

export const Messages: Story = {
  render: () => ({
    components: { Attachment, Avatar, Bubble, Button, Marker, Message, MessageScroller, Trace },
    setup: () => ({ updates: ref(0), steps: [
      { id: 'review', title: 'Review settings', detail: 'Checked the export format.', status: 'complete' },
      { id: 'export', title: 'Prepare export', status: 'running' },
    ] }),
    template: `<div class="story-stack" style="max-width: 540px">
      <MessageScroller label="Workspace conversation" style="max-block-size: 360px">
        <Marker>Today</Marker>
        <Message author="Alex" time="09:41" datetime="09:41">
          <template #avatar><Avatar label="Alex" initials="A" /></template>
          Can you share the latest export?
        </Message>
        <Message align="end" author="Sam" time="09:42">
          <template #body><Bubble>Here’s the current version.</Bubble></template>
          <template #actions><Attachment name="workspace.json" description="24 KB" :progress="0.65" /></template>
        </Message>
        <Trace :steps="steps" />
        <Message v-for="update in updates" :key="update" author="Sam">Update {{ update }}</Message>
      </MessageScroller>
      <Button size="md" @click="updates++">Add message</Button>
    </div>`,
  }),
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText('Can you share the latest export?').tagName).toBe('P')
    await userEvent.click(canvas.getByRole('button', { name: 'Review settings' }))
    await expect(canvas.getByText('Checked the export format.')).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Add message' }))
    await expect(canvas.getByText('Update 1')).toBeVisible()
  },
}
