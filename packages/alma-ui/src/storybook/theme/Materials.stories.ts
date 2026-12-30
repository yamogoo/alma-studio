import type { Meta, StoryObj } from '@storybook/vue3-vite'
import MaterialExample from './MaterialExample.vue'

const meta = {
  title: 'Foundations/Materials',
  component: MaterialExample,
  args: { mode: 'light', diagnostics: true, config: {
    materialRecipes: { Popover: { material: 'floatingChrome', overrides: { dispersion: .32 } } },
    materials: { floatingChrome: { refraction: .16 } },
  } },
} satisfies Meta<typeof MaterialExample>
export default meta
type Story = StoryObj<typeof meta>
export const FloatingToolbar: Story = {}
export const Dark: Story = { args: { mode: 'dark', count: 3 } }
export const MissingSource: Story = { args: { disabledSource: true } }
export const ReducedTransparency: Story = { args: { reduced: true } }
