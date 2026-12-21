import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, within } from 'storybook/test'
import { ref } from 'vue'
import Button from '../../actions/button/Button.vue'
import Card from '../../surfaces/card/Card.vue'
import ZoomCanvas from './ZoomCanvas.vue'

const meta = {
  title: 'Components/Layout/ZoomCanvas',
  component: ZoomCanvas,
  args: { label: 'Artboards' },
  render: args => ({
    components: { Button, Card, ZoomCanvas },
    setup() {
      const canvas = ref<InstanceType<typeof ZoomCanvas>>()
      return { args, canvas }
    },
    template: `
      <Button size="sm" @click="canvas.fit()">Fit all</Button>
      <Button size="sm" @click="canvas.zoomTo(1)">100%</Button>
      <ZoomCanvas ref="canvas" v-bind="args" style="height: 400px">
        <div style="display:grid;grid-template-columns:repeat(4,320px);grid-auto-rows:240px;gap:32px">
          <Card v-for="i in 12" :key="i">Artboard {{ i }}</Card>
        </div>
      </ZoomCanvas>`,
  }),
} satisfies Meta<typeof ZoomCanvas>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvasElement, userEvent }) => {
    const view = within(canvasElement)
    const canvas = view.getByRole('region', { name: 'Artboards' })
    await userEvent.click(view.getByRole('button', { name: 'Fit all' }))
    const last = view.getByText('Artboard 12').getBoundingClientRect()
    await expect(last.right).toBeLessThanOrEqual(canvas.getBoundingClientRect().right)
    await expect(last.bottom).toBeLessThanOrEqual(canvas.getBoundingClientRect().bottom)
  },
}
