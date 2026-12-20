import type { Meta, StoryObj } from '@storybook/vue3-vite'
import ThemeTokenCatalog from './ThemeTokenCatalog.vue'

const meta = {
  title: 'Theme Tokens',
  component: ThemeTokenCatalog,
  tags: ['!autodocs'],
  parameters: { controls: { disable: true } },
} satisfies Meta<typeof ThemeTokenCatalog>

export default meta
type Story = StoryObj<typeof meta>

export const Catalog: Story = {}
