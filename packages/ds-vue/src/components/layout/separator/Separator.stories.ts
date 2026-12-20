import type { Meta, StoryObj } from '@storybook/vue3-vite'
import Separator from './Separator.vue'
const meta = {
  id: '02-coreds-layout-almaseparator',
  title: 'Components/Layout/Separator',
  component: Separator,
  parameters: {
    docs: {
      description: {
        component:
          'Visual and semantic separator between groups. Choose horizontal or vertical orientation; the host supplies available width or height. Use surrounding layout to give a vertical separator a block size.',
      },
    },
  },
  args: { orientation: 'horizontal' },
  render: (args) => ({
    components: { Separator },
    setup() {
      return { args }
    },
    template:
      '<div style="display:flex;gap:16px;min-height:64px"><span>Before</span><Separator v-bind="args" /><span>After</span></div>',
  }),
} as Meta<typeof Separator>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Vertical: Story = { args: { orientation: 'vertical' } }
