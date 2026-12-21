import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import { ref } from 'vue'
import Button from '../actions/button/Button.vue'
import Icon from '../data-display/icon/Icon.vue'
import HistoryPanel from '../navigation/history-panel/HistoryPanel.vue'
import ActionMessageProvider from './action-message/ActionMessageProvider.vue'
import type { ActionMessageItem } from './action-message/actionMessage'
import Notice from './action-message/Notice.vue'
import EmptyStateBlock from './empty-state/EmptyStateBlock.vue'
import NotificationSheet from './notification-sheet/NotificationSheet.vue'
import NotificationSheetContent from './notification-sheet/NotificationSheetContent.vue'
import NotificationSheetHeader from './notification-sheet/NotificationSheetHeader.vue'
import NotificationSheetProvider from './notification-sheet/NotificationSheetProvider.vue'
import ProgressBar from './progress-bar/ProgressBar.vue'
import Skeleton from './skeleton/Skeleton.vue'
import SplashScreen from './splash-screen/SplashScreen.vue'

const meta = { title: 'Components/Feedback/Feedback Patterns' } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

export const Loading: Story = {
  render: () => ({
    components: { Icon, ProgressBar, Skeleton, SplashScreen },
    template: `<div class="story-stack" style="max-width:420px">
      <SplashScreen title="Preparing workspace" status="Loading palette" :progress="0.65" version="1.0">
        <template #logo><Icon name="palette" :size="32" /></template>
      </SplashScreen>
      <ProgressBar aria-label="Checking for updates" />
      <div aria-busy="true" class="story-stack">
        <Skeleton width="70%" /><Skeleton size="sm" width="50%" />
      </div>
    </div>`,
  }),
}

export const EmptyWorkspace: Story = {
  render: () => ({
    components: { EmptyStateBlock, HistoryPanel, Icon, Notice },
    setup: () => ({ isReady: ref(false) }),
    template: `<div class="story-stack" style="max-width:450px">
      <HistoryPanel :can-undo="isReady" @undo="isReady = false" />
      <EmptyStateBlock v-if="!isReady" title="No colors saved" description="Add a color to start the palette." action-label="Add color" @action="isReady = true">
        <template #illustration><Icon name="palette" :size="32" /></template>
      </EmptyStateBlock>
      <Notice v-else intent="success" label="Color added" :delay="0" />
    </div>`,
  }),
}

export const ActionMessages: Story = {
  render: () => ({
    components: { ActionMessageProvider, Button },
    setup() {
      const messages = ref<ActionMessageItem[]>([])
      const result = ref('')
      let id = 0
      function show() {
        messages.value.push({
          id: ++id, title: 'Palette saved', description: 'Your changes are available.', intent: 'success',
          actions: [{ id: 'undo', label: 'Undo save' }],
        })
      }
      return { messages, result, show }
    },
    template: `<ActionMessageProvider :messages="messages" align="start" @action="result = $event.actionId" @dismiss="result = $event.reason">
      <Button @click="show">Save palette</Button>
      <output aria-label="Message result">{{ result }}</output>
    </ActionMessageProvider>`,
  }),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(canvas.getByRole('button', { name: 'Save palette' }))
    await userEvent.click(await body.findByRole('button', { name: 'Undo save' }))
    await expect(canvas.getByLabelText('Message result')).toHaveTextContent('undo')
    await userEvent.click(body.getByRole('button', { name: 'Dismiss message' }))
    await expect(canvas.getByLabelText('Message result')).toHaveTextContent('manual')
  },
}

export const Notification: Story = {
  render: () => ({
    components: { Button, NotificationSheet, NotificationSheetContent, NotificationSheetHeader, NotificationSheetProvider },
    setup: () => ({ open: ref(false) }),
    template: `<NotificationSheetProvider style="min-height:220px">
      <Button @click="open = true">Show notification</Button>
      <template #notifications>
        <NotificationSheet v-model="open" label="Connection update">
          <NotificationSheetHeader title="Connection update" divider />
          <NotificationSheetContent label="You are back online." icon="check" />
        </NotificationSheet>
      </template>
    </NotificationSheetProvider>`,
  }),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Show notification' }))
    await waitFor(() => expect(canvas.getByText('You are back online.')).toBeVisible())
    await userEvent.click(canvas.getByRole('button', { name: 'Close notification' }))
    await waitFor(() => expect(canvas.queryByText('You are back online.')).not.toBeInTheDocument())
  },
}
