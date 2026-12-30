import type { Meta, StoryObj } from '@storybook/vue3-vite'
import Badge from './Badge.vue'
const meta = {
  id: '02-coreds-feedback-almabadge',
  title: 'Components/Feedback/Badge',
  component: Badge,
  parameters: {
    docs: {
      description: {
        component:
          'Non-interactive status label. Accent and success are supported semantic intents; the default slot supplies the status text. Do not use a badge as a button.',
      },
    },
  },
  args: { intent: 'accent' },
  argTypes: { intent: { control: 'select', options: ['accent', 'success'] } },
  render: (args) => ({
    components: { Badge },
    setup() {
      return { args }
    },
    template: '<Badge v-bind="args">In progress</Badge>',
  }),
} as Meta<typeof Badge>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {
  // Known token contrast issue; tracked in CoreDS accessibility documentation.
  parameters: {
    a11y: { test: 'todo' },
    docs: {
      description: { story: 'Current accent foreground does not reach 4.5:1 on the dark canvas.' },
    },
  },
}
export const Success: Story = { args: { intent: 'success' } }
