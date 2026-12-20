import { dsPrefix } from '@alma-tokens/tokens/prefix'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import { ref, type DefineComponent } from 'vue'
import VirtualList, { type VirtualListHandle } from './VirtualList.vue'
import Button from '../../actions/button/Button.vue'

const StoryVirtualList = VirtualList as unknown as DefineComponent

const meta = {
  title: 'Components/Layout/VirtualList',
  component: StoryVirtualList,
  parameters: {
    docs: {
      description: {
        component: 'Renders only the nearby records of a large list. Variable row heights are measured automatically, and the active record can remain mounted while scrolling.',
      },
    },
  },
  render: () => ({
    components: { VirtualList: StoryVirtualList, Button },
    setup() {
      const items = Array.from({ length: 1000 }, (_, index) => ({ id: String(index), label: `Token ${index + 1}`, long: index % 3 === 0 }))
      const list = ref<VirtualListHandle>()
      return { items, list, keyOf: (item: typeof items[number]) => item.id }
    },
    template: `
      <Button @click="list?.scrollToKey('799', { align: 'start' })">Jump to token 800</Button>
      <VirtualList
        ref="list"
        :items="items"
        :item-key="keyOf"
        :estimated-size="44"
        :pinned-keys="['0']"
        aria-label="Tokens"
        style="block-size:calc(8 * var(--${dsPrefix}-sizing-size-7))"
      >
        <template #default="{ item }">
          <div
            :data-token="item.id"
            :style="{ minBlockSize: item.long ? 'var(--${dsPrefix}-sizing-size-8)' : 'var(--${dsPrefix}-sizing-size-6)', padding: 'var(--${dsPrefix}-sizing-spacing-4)', boxSizing: 'border-box' }"
          >{{ item.label }}<div v-if="item.long">Token description</div></div>
        </template>
      </VirtualList>`,
  }),
} satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvasElement, userEvent }) => {
    const canvas = within(canvasElement)
    const viewport = canvas.getByLabelText('Tokens')
    await waitFor(() => expect(viewport.querySelector('[data-token="1"]')).not.toBeNull())
    expect(viewport.querySelectorAll('[data-token]').length).toBeLessThan(100)
    await userEvent.click(canvas.getByRole('button', { name: 'Jump to token 800' }))
    await waitFor(() => {
      const row = viewport.querySelector('[data-token="799"]')!
      expect(row).not.toBeNull()
      expect(row.getBoundingClientRect().top).toBeGreaterThanOrEqual(viewport.getBoundingClientRect().top - 2)
      expect(row.getBoundingClientRect().top).toBeLessThan(viewport.getBoundingClientRect().bottom)
      expect(viewport.querySelector('[data-token="0"]')).not.toBeNull()
      expect(viewport.querySelectorAll('[data-token]').length).toBeLessThan(100)
    })
  },
}
