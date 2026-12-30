import { ref } from 'vue'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { Button, AnimatedContainer } from '../../../index'
const meta = {
  title: 'Components/Motion/Lifecycle',
  component: AnimatedContainer,
  parameters: {
    docs: {
      description: {
        component:
          'AnimatedContainer lifecycle playground. Resize content, cancel a pending transition and mount/unmount the instance. The exposed cancel method and transition-start/end/cancel events let the host coordinate motion without leaking observers or frames.',
      },
    },
  },
  render: (args) => ({
    components: { Button, AnimatedContainer },
    setup() {
      return {
        args,
        mounted: ref(true),
        expanded: ref(false),
        panel: ref<InstanceType<typeof AnimatedContainer>>(),
        status: ref('Idle'),
      }
    },
    template: `<div style="display:grid;gap:16px;max-width:480px">
      <div><Button @click="expanded = !expanded">Resize</Button>
      <Button @click="panel?.cancel()">Cancel</Button>
      <Button @click="mounted = !mounted">Mount / unmount</Button></div>
      <output>{{ status }}</output>
      <AnimatedContainer v-if="mounted" ref="panel" v-bind="args" :transition-key="Number(expanded)" @transition-start="status = 'Running'" @transition-end="status = 'Finished'" @transition-cancel="status = 'Cancelled'">
        <p>Content size is measured after rendering.</p><p v-if="expanded">Unmount while resizing to exercise cleanup of observers, animation frames, timers and media listeners.</p>
      </AnimatedContainer>
    </div>`,
  }),
} satisfies Meta<typeof AnimatedContainer>
export default meta
export const MountAndCancel: StoryObj<typeof meta> = {}
