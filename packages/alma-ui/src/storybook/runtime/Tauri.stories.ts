import type { Meta, StoryObj } from '@storybook/vue3-vite'
import TauriRuntimeStory from './TauriRuntimeStory.vue'

const meta = {
  title: 'Foundations/Runtime/Tauri',
  component: TauriRuntimeStory,
  parameters: {
    docs: { description: { component: 'Simulated host state using the browser-safe runtime adapter. Native Tauri APIs are not invoked.' } },
  },
  argTypes: {
    host: { control: 'select', options: ['web', 'macos', 'windows', 'linux', 'ios', 'android'] },
    theme: { control: 'inline-radio', options: ['light', 'dark'] },
    focused: { control: 'boolean' },
    density: { control: 'inline-radio', options: ['default', 'compact', 'comfortable'] },
  },
  args: { host: 'web', theme: 'light', focused: true, density: 'default' },
} satisfies Meta<typeof TauriRuntimeStory>

export default meta
type Story = StoryObj<typeof meta>
export const Simulation: Story = {}
