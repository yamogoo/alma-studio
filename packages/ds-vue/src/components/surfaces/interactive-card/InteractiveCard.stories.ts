import { dsPrefix } from '@alma-tokens/tokens/prefix'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import { ref } from 'vue'
import InteractiveCard from './InteractiveCard.vue'

const meta = {
  // Preserve existing story links while displaying the canonical CoreDS name.
  id: '02-coreds-surfaces-almainteractivecard',
  title: 'Components/Surfaces/InteractiveCard',
  component: InteractiveCard,
  args: { intent: 'neutral', treatment: 'solid', onClick: fn() },
  argTypes: {
    intent: { control: 'inline-radio', options: ['neutral', 'accent'] },
    treatment: { control: 'inline-radio', options: ['solid', 'outline'] },
    state: {
      control: 'select',
      options: [undefined, 'default', 'hover', 'pressed', 'selected', 'disabled'],
    },
  },
  parameters: {
    docs: {
      description: {
        component:
          'Interactive surface from CoreDS 2113:4080. A destination renders a native link; otherwise it is a native button. Selected and disabled are controlled independently of native hover and focus. Do not nest other interactive controls in the card.',
      },
    },
  },
  render: (args) => ({
    components: { InteractiveCard },
    setup: () => ({ args }),
    template: `<InteractiveCard v-bind="args" style="width:384px;min-height:220px">
      <span style="padding:24px" :style="{ color: args.intent === 'accent' && args.treatment === 'solid' ? 'var(--${dsPrefix}-color-surface-accent-solid-low-default-fg)' : undefined }">Explore a learning module</span>
    </InteractiveCard>`,
  }),
} satisfies Meta<typeof InteractiveCard>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Explore a learning module' }))
    await expect(args.onClick).toHaveBeenCalledOnce()
  },
}
export const Hover: Story = { args: { state: 'hover' } }
export const Pressed: Story = { args: { state: 'pressed' } }
export const Selected: Story = { args: { selected: true } }
export const Disabled: Story = {
  args: { disabled: true, onClick: fn() },
  play: async ({ canvas, userEvent, args }) => {
    const card = canvas.getByRole('button', { name: 'Explore a learning module' })
    await expect(card).toBeDisabled()
    await userEvent.click(card)
    await expect(args.onClick).not.toHaveBeenCalled()
  },
}
export const Accent: Story = { args: { intent: 'accent' } }
export const Outline: Story = { args: { treatment: 'outline' } }
export const NativeLink: Story = {
  args: { href: '/academy', onClick: fn((event: MouseEvent) => event.preventDefault()) },
}
export const ToggleSelection: Story = {
  render: () => ({
    components: { InteractiveCard },
    setup: () => ({ selected: ref(false) }),
    template:
      '<InteractiveCard :selected="selected" @click="selected = !selected" style="width:384px;min-height:220px"><span style="padding:24px">Select module</span></InteractiveCard>',
  }),
  play: async ({ canvas, userEvent }) => {
    const card = canvas.getByRole('button', { name: 'Select module' })
    await expect(card).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(card)
    await expect(card).toHaveAttribute('aria-pressed', 'true')
    await userEvent.keyboard(' ')
    await expect(card).toHaveAttribute('aria-pressed', 'false')
  },
}
export const AllVariants: Story = {
  render: () => ({
    components: { InteractiveCard },
    setup: () => ({
      intents: ['neutral', 'accent'],
      treatments: ['solid', 'outline'],
      states: ['default', 'hover', 'pressed', 'selected', 'disabled'],
    }),
    template: `<div style="display:grid;grid-template-columns:repeat(4,220px);gap:24px;padding:8px">
      <template v-for="state in states" :key="state"><template v-for="treatment in treatments" :key="treatment">
        <InteractiveCard v-for="intent in intents" :key="intent" :intent="intent" :treatment="treatment" :state="state" style="min-height:160px">
          <span style="padding:24px" :style="{ color: intent === 'accent' && treatment === 'solid' ? 'var(--${dsPrefix}-color-surface-accent-solid-low-default-fg)' : undefined }">{{ intent }} / {{ treatment }} / {{ state }}</span>
        </InteractiveCard>
      </template></template></div>`,
  }),
}
