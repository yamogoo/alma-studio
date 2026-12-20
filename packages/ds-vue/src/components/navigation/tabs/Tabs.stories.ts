import { ref, watch } from 'vue'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn, waitFor } from 'storybook/test'
import Tabs from './Tabs.vue'
const meta = {
  id: 'alma-tabs',
  title: 'Components/Navigation/Tabs',
  component: Tabs,
  parameters: {
    // Current Figma inactive foreground + 90% opacity falls below AA contrast.
    // Keep axe findings visible as todos; see the accessibility panel.
    a11y: { test: 'todo' },
    docs: {
      description: {
        component:
          'Controlled tab group with accessible list/panels and reusable Tab triggers. v-model owns selection; Ark owns roving focus and Arrow/Home/End keys. scroll-only browses without selecting, while first-visible activates the leading snapped enabled tab. Use listOnly and panelId for a host-owned panel.',
      },
    },
  },
  argTypes: {
    size: { control: 'inline-radio', options: ['md', 'lg', 'xl'] },
    scrollMode: { control: 'inline-radio', options: ['scroll-only', 'first-visible'] },
  },
  args: {
    'onUpdate:modelValue': fn(),
    modelValue: 'main',
    size: 'md',
    label: 'Difficulty',
    scrollMode: 'scroll-only',
    items: [
      { value: 'main', label: 'Main Track' },
      { value: 'easy', label: 'Easy' },
      { value: 'hard', label: 'Hard', disabled: true },
    ],
  },
} satisfies Meta<typeof Tabs>
export default meta
export const Keyboard: StoryObj<typeof meta> = {
  render: (args) => ({
    components: { Tabs },
    setup() {
      const value = ref(args.modelValue)
      watch(
        () => args.modelValue,
        (next) => {
          value.value = next
        },
      )
      return { args, value }
    },
    template:
      '<Tabs v-bind="args" v-model="value"><template #main>Use arrow keys to change tabs.</template><template #easy>Easy challenges</template></Tabs>',
  }),
  play: async ({ canvas, userEvent }) => {
    const first = canvas.getByRole('tab', { name: 'Main Track' })
    first.focus()
    await userEvent.keyboard('{ArrowRight}')
    await waitFor(() =>
      expect(canvas.getByRole('tab', { name: 'Easy' })).toHaveAttribute('aria-selected', 'true'),
    )
    await userEvent.keyboard('{Home}')
    await waitFor(() => expect(first).toHaveFocus())
    await waitFor(() => expect(first).toHaveAttribute('aria-selected', 'true'))
  },
}
export const Large: StoryObj<typeof meta> = { ...Keyboard, play: undefined, args: { size: 'lg' } }
export const ExtraLarge: StoryObj<typeof meta> = {
  ...Keyboard,
  play: undefined,
  args: { size: 'xl' },
}
export const LongLabels: StoryObj<typeof meta> = {
  ...Keyboard,
  play: undefined,
  args: {
    size: 'xl',
    items: [
      { value: 'main', label: 'Chemistry & Materials Science' },
      { value: 'easy', label: 'Biotechnology & Healthcare' },
      { value: 'hard', label: 'Energy & Sustainability', disabled: true },
    ],
  },
}
export const TouchScroll: StoryObj<typeof meta> = {
  ...LongLabels,
  decorators: [
    (story) => ({
      components: { story },
      template: '<div style="width: 320px; max-width: 100%"><story /></div>',
    }),
  ],
  parameters: {
    docs: {
      description: {
        story:
          'Drag with the mouse or swipe to browse one tab at a time. Labels follow the pointer while held. Each stop aligns a tab to the leading edge; selection stays unchanged until a click, tap or keyboard activation. Vertical gestures still scroll the page.',
      },
    },
  },
}
export const FirstVisibleActive: StoryObj<typeof meta> = {
  ...TouchScroll,
  args: { ...LongLabels.args, scrollMode: 'first-visible' },
  parameters: {
    docs: {
      description: {
        story:
          'The first tab at the leading edge becomes active when scrolling settles. Scrolling does not move keyboard focus. Switch scrollMode to compare with scroll-only.',
      },
    },
  },
}
