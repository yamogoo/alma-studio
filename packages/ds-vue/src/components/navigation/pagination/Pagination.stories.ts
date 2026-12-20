import { ref, watch } from 'vue'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, userEvent, within } from 'storybook/test'
import Pagination from './Pagination.vue'

const meta = {
  id: 'alma-pagination',
  title: 'Components/Navigation/Pagination',
  component: Pagination,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'Compact carousel page controls. Bind a one-based page with v-model, supply the reachable page count, and scroll the content when the model changes. Localize label and pageLabel in the host application.',
      },
    },
  },
  args: { modelValue: 1, count: 3, label: 'Carousel pages', disabled: false },
  render: (args) => ({
    components: { Pagination },
    setup() {
      const page = ref(args.modelValue)
      watch(
        () => args.modelValue,
        (value) => (page.value = value),
      )
      return { args, page }
    },
    template: '<Pagination v-bind="args" v-model="page" />',
  }),
} satisfies Meta<typeof Pagination>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Go to page 2' }))
    await expect(canvas.getByRole('button', { name: 'Go to page 2' })).toHaveAttribute(
      'aria-current',
      'page',
    )
  },
}
export const LastPage: Story = { args: { modelValue: 4, count: 4 } }
export const Disabled: Story = { args: { disabled: true } }
