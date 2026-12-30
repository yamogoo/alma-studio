import { dsPrefix } from '@alma-tokens/tokens/prefix'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, userEvent, within } from 'storybook/test'
import Carousel from './Carousel.vue'
import Pagination from '../pagination/Pagination.vue'

const meta = {
  id: 'alma-carousel',
  title: 'Components/Navigation/Carousel',
  component: Carousel,
  args: { label: 'Example items', viewportId: 'example-items' },
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Horizontal list powered by Ark UI Carousel. Supply list items in the default slot and navigation in the controls slot. v-model uses one-based reachable pages. CSS properties control slide width, gap, start/end insets, viewport width and viewport offset. Mouse drag, native touch and horizontal wheel scrolling, keyboard navigation and resize preserve the selected page.',
      },
    },
  },
  render: (args) => ({
    components: { Carousel, Pagination },
    setup: () => ({ args }),
    template: `
      <Carousel v-bind="args" style="inline-size:min(640px,100%); --${dsPrefix}-carousel-slide-size:240px; --${dsPrefix}-carousel-gap:16px">
        <li v-for="item in 4" :key="item" style="padding:24px; min-block-size:160px; border:1px solid var(--${dsPrefix}-color-palette-gray-600); border-radius:16px">
          <a :href="'#item-' + item">Item {{ item }}</a>
        </li>
        <template #controls="{ page, pageCount, scrollTo }">
          <Pagination v-if="pageCount > 1" :model-value="page" :count="pageCount" label="Item pages" controls="example-items" @update:model-value="scrollTo" />
        </template>
      </Carousel>`,
  }),
} satisfies Meta<typeof Carousel>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const secondPage = await canvas.findByRole('button', { name: 'Go to page 2' })
    await userEvent.click(secondPage)
    await expect(secondPage).toHaveAttribute('aria-current', 'page')
  },
}
export const Loop: Story = { args: { options: { loop: true } } }
export const FreeDrag: Story = { args: { options: { dragFree: true } } }
export const SinglePage: Story = {
  render: (args) => ({
    components: { Carousel, Pagination },
    setup: () => ({ args }),
    template: `
      <Carousel v-bind="args" style="inline-size:min(640px,100%); --${dsPrefix}-carousel-slide-size:240px">
        <li>One item, no scrolling needed</li>
        <template #controls="{ page, pageCount, scrollTo }">
          <Pagination v-if="pageCount > 1" :model-value="page" :count="pageCount" label="Item pages" @update:model-value="scrollTo" />
        </template>
      </Carousel>`,
  }),
}
