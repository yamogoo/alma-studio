import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { Button } from '../../../index'
import Card from './Card.vue'
const meta = {
  // Preserve existing story links while displaying the canonical CoreDS name.
  id: '02-coreds-surfaces-almacard',
  title: 'Components/Surfaces/Card',
  component: Card,
  parameters: {
    docs: {
      description: {
        component:
          'Non-interactive content surface with CoreDS padding, radius and theme colors. Compose headings and independent controls in its default slot. Use InteractiveCard when the complete surface itself is an action.',
      },
    },
  },
  args: {},
  render: (args) => ({
    components: { Card, Button },
    setup() {
      return { args }
    },
    template:
      '<Card><h2>Learning progress</h2><p>Reusable surface with application tokens.</p><Button>Continue</Button></Card>',
  }),
} as Meta<typeof Card>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
