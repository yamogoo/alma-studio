import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import { ref } from 'vue'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import Beam, { beamIntents } from './Beam.vue'
import Button from '../../actions/button/Button.vue'
import Card from '../../surfaces/card/Card.vue'

const meta = {
  id: 'alma-beam',
  title: 'Components/Motion/Beam',
  component: Beam,
  tags: ['autodocs'],
  args: { intent: 'action', size: 'md' },
  argTypes: {
    intent: { control: 'select', options: beamIntents },
    size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] },
    duration: { control: { type: 'number', min: 1 } },
    paused: { control: 'boolean' },
    disabled: { control: 'boolean' },
  },
  parameters: {
    docs: {
      description: {
        component: 'A decorative light travelling around a positioned element. The radius follows its parent. Choose any Surface intent; the glow follows the active theme. Under reduced motion it becomes a static outline.',
      },
    },
  },
  render: (args) => ({
    components: { Beam, Card, Button },
    setup: () => ({ args, continued: ref(false) }),
    template: `<Card style="position: relative">
      <Beam v-bind="args" />
      <Button intent="action" @click="continued = true">{{ continued ? 'Continued' : 'Continue' }}</Button>
    </Card>`,
  }),
} satisfies Meta<typeof Beam>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, userEvent }) => {
    const beam = canvas.getByRole('button', { name: 'Continue' }).parentElement?.querySelector(`.${dsPrefix}-beam`)
    await expect(beam).toHaveAttribute('aria-hidden', 'true')
    await expect(getComputedStyle(beam!).pointerEvents).toBe('none')
    await userEvent.click(canvas.getByRole('button', { name: 'Continue' }))
    await expect(canvas.getByRole('button', { name: 'Continued' })).toBeVisible()
  },
}

export const AllIntents: Story = {
  render: (args) => ({
    components: { Beam, Card },
    setup: () => ({
      args,
      beamIntents,
      gridStyle: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: `var(--${dsPrefix}-sizing-spacing-8)` },
    }),
    template: `<div :style="gridStyle">
      <Card v-for="intent in beamIntents" :key="intent" style="position: relative">
        <Beam v-bind="args" :intent="intent" />{{ intent }}
      </Card>
    </div>`,
  }),
}

export const Paused: Story = { args: { paused: true } }
export const Disabled: Story = { args: { disabled: true } }
