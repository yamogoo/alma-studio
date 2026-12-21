import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import { ref } from 'vue'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import Beam, { beamIntents } from './Beam.vue'
import Button from '../../actions/button/Button.vue'
import Card from '../../surfaces/card/Card.vue'
import BeamExample from '../../../storybook/motion/BeamExample.vue'

const meta = {
  id: 'alma-beam',
  title: 'Components/Motion/Beam',
  component: Beam,
  tags: ['autodocs'],
  args: { size: 'md' },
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
        component: 'An amber highlight travels along the rounded edge of a positioned parent. Leave room outside for the glow. Choose a Surface intent to change its color. Reduced motion keeps the highlight still.',
      },
    },
  },
  render: (args) => ({
    components: { Beam, BeamExample },
    setup: () => ({ args }),
    template: '<BeamExample><Beam v-bind="args" /></BeamExample>',
  }),
} satisfies Meta<typeof Beam>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Paused: Story = { args: { paused: true } }
export const Disabled: Story = { args: { disabled: true } }

export const WithButton: Story = {
  render: (args) => ({
    components: { Beam, Card, Button },
    setup: () => ({ args, continued: ref(false) }),
    template: `<Card style="position: relative">
      <Beam v-bind="args" />
      <Button intent="action" @click="continued = true">{{ continued ? 'Continued' : 'Continue' }}</Button>
    </Card>`,
  }),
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
      gridStyle: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: `var(--${dsPrefix}-sizing-spacing-9)` },
    }),
    template: `<div :style="gridStyle">
      <Card v-for="intent in beamIntents" :key="intent" style="position: relative">
        <Beam v-bind="args" :intent="intent" />{{ intent }}
      </Card>
    </div>`,
  }),
}
