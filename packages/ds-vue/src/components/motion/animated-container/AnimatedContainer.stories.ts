import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import AnimatedContainer from './AnimatedContainer.vue'
import Button from '../../actions/button/Button.vue'
import Card from '../../surfaces/card/Card.vue'
const meta = {
  id: 'alma-animatedcontainer',
  title: 'Components/Motion/AnimatedContainer',
  component: AnimatedContainer,
  argTypes: {
    driver: { control: 'inline-radio', options: ['auto', 'css'] },
    animateSize: { control: 'select', options: ['height', 'width', 'both'] },
    easing: { control: 'text' },
    duration: { control: { type: 'range', min: 0, max: 1500, step: 20 } },
    animateContent: { control: 'boolean' },
    disabled: { control: 'boolean' },
  },
  parameters: {
    docs: {
      description: {
        component:
          'Content and size transitions with refresh/cancel handles. Compare Motion and CSS only in the toolbar. The css driver keeps this container on CSS in both modes. Reduced motion and zero duration apply changes immediately.',
      },
    },
  },
} satisfies Meta<typeof AnimatedContainer>
export default meta
type Story = StoryObj<typeof meta>
export const DynamicContent: Story = {
  render: (args) => ({
    components: { AnimatedContainer, Button, Card },
    setup: () => ({ args, expanded: ref(false), message: ref(false) }),
    template: `<Button @click="expanded = !expanded">Expand / contract</Button>
      <Button @click="message = !message">Toggle validation / dynamic content</Button>
      <AnimatedContainer v-bind="args" :transition-key="Number(expanded)">
        <Card><h2>{{ expanded ? 'Expanded panel' : 'Compact panel' }}</h2>
        <p v-if="expanded">Additional content wraps naturally and determines the destination size.</p>
        <p v-if="message" role="status">Dynamic validation message.</p></Card>
      </AnimatedContainer>`,
  }),
}
export const ReducedMotion: Story = { ...DynamicContent, args: { duration: 0 } }
export const Width: Story = { ...DynamicContent, args: { animateSize: 'width' } }
export const Disabled: Story = { ...DynamicContent, args: { disabled: true } }
export const BothAxes: Story = { ...DynamicContent, args: { animateSize: 'both' } }
