import type { Meta, StoryObj } from '@storybook/vue3-vite'
import PalettePreview from '../palette-preview/PalettePreview.vue'
import Swatch from './Swatch.vue'

const meta = {
  // Preserve existing Color/Swatch links when organizing the active DS catalog.
  id: 'color-swatch',
  title: 'Components/Data Display/Swatch',
  component: Swatch,
  args: { hex: '#6750A4', alpha: 1, size: 'md', ariaLabel: 'Accent' },
  argTypes: {
    size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] },
    alpha: { control: { type: 'range', min: 0, max: 1, step: 0.01 } },
  },
} satisfies Meta<typeof Swatch>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}
export const Transparent: Story = { args: { alpha: 0.4 } }
export const Interactive: Story = { args: { interactive: true } }
export const Palette: Story = {
  render: () => ({
    components: { PalettePreview },
    setup: () => ({
      items: ['#F5F0FF', '#D0BCFF', '#A78BDA', '#6750A4', '#4F378B', '#21005D'].map(
        (color, index) => ({ id: String(index), name: `Accent ${index * 100}`, color }),
      ),
    }),
    template: '<PalettePreview :items="items" layout="plain" />',
  }),
}
