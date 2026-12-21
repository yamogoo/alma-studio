import { Camera, Check, X } from '@lucide/vue'
import { CheckIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import { IconCheck, IconX } from '@tabler/icons-vue'
import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import { AlmaThemeProvider, Icon, IconButton, defineIconLibrary, defineTheme } from '../../../index'

const libraries = [
  defineIconLibrary('lucide', { check: Check, close: X, camera: Camera }),
  defineIconLibrary('heroicons', { check: CheckIcon, close: XMarkIcon }),
  defineIconLibrary('tabler', { check: IconCheck, close: IconX }),
]
const meta = {
  title: 'Components/Data Display/Icon libraries',
  args: { library: 'lucide' },
  argTypes: { library: { options: ['alma', ...libraries.map(item => item.name)], control: 'inline-radio' } },
} satisfies Meta<{ library: string }>
export default meta

export const Libraries: StoryObj<typeof meta> = {
  render: args => ({
    components: { AlmaThemeProvider, Icon, IconButton },
    setup: () => ({ args, libraries, Camera, defineTheme }),
    template: `
      <AlmaThemeProvider :icon-libraries="libraries" :theme="defineTheme({ name: 'product', icons: { library: args.library } })">
        <div class="story-stack">
          <div class="story-row">Theme · {{ args.library }}
            <Icon name="check" label="Selected" :size="24"/>
            <IconButton name="close" label="Close"/>
          </div>
          <div class="story-row">Lucide <Icon name="lucide:check" label="Lucide" :size="24"/></div>
          <div class="story-row">Heroicons <Icon name="heroicons:check" label="Heroicons" :size="24"/></div>
          <div class="story-row">Tabler <Icon name="tabler:check" label="Tabler" :size="24"/></div>
          <div class="story-row">Direct import <IconButton :icon="Camera" label="Take a photo"/></div>
        </div>
      </AlmaThemeProvider>`,
  }),
  play: async ({ canvas }) => {
    for (const name of ['Selected', 'Lucide', 'Heroicons', 'Tabler']) {
      const icon = canvas.getByRole('img', { name })
      await expect(icon).toBeVisible()
      const svg = icon.querySelector('svg') ?? icon
      await expect(svg.getBoundingClientRect().width).toBe(24)
    }
    await expect(canvas.getByRole('button', { name: 'Take a photo' }).querySelector('.lucide-camera')).toBeVisible()
  },
}
