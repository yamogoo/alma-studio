import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, waitFor, within } from 'storybook/test'
import ThemeExample from './ThemeExample.vue'

const meta = {
  title: 'Foundations/Theme presets',
  component: ThemeExample,
  args: { mode: 'dark', density: 'compact' },
  argTypes: {
    mode: { control: 'inline-radio', options: ['light', 'dark', 'system'] },
    density: { control: 'inline-radio', options: ['default', 'compact', 'comfortable'] },
  },
} satisfies Meta<typeof ThemeExample>
export default meta

export const Presets: StoryObj<typeof meta> = {
  play: async ({ canvas, userEvent }) => {
    const trigger = canvas.getByRole('button', { name: 'Подтвердить' })
    const local = within(trigger.closest<HTMLElement>('[data-alma-theme]')!)
    await userEvent.click(trigger)
    const dialog = await local.findByRole('dialog')
    await waitFor(() => expect(dialog).toBeVisible())
    const save = within(dialog).getByRole('button', { name: 'Сохранить изменения' })
    await expect(save).toHaveClass(...trigger.classList)
    await userEvent.keyboard('{Escape}')
  },
}
