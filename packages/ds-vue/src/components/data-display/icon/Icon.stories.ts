import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { icons, type IconName } from '../../../icons'
import Icon from './Icon.vue'
import IconGallery from './IconGallery.vue'
const names = Object.keys(icons) as IconName[]
const meta = {
  id: '02-coreds-data-display-almaicon',
  title: 'Components/Data Display/Icon',
  component: Icon,
  parameters: {
    docs: {
      description: {
        component:
          'CoreDS icon registry. Supply label when an icon conveys standalone meaning; omit label for decorative icons inside a named control. Size changes the SVG geometry without changing its source.',
      },
    },
  },
  args: { name: 'help', label: 'Help', size: 24 },
  argTypes: {
    name: {
      control: 'select',
      options: names,
    },
  },
  render: (args) => ({
    components: { Icon },
    setup() {
      return { args }
    },
    template: '<Icon v-bind="args" />',
  }),
} as Meta<typeof Icon>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Gallery: Story = {
  parameters: { controls: { include: ['size'] } },
  render: args => ({
    components: { IconGallery },
    setup: () => ({ args }),
    template: '<IconGallery :size="args.size" />',
  }),
}
