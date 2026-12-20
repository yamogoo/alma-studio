import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn, waitFor, within } from 'storybook/test'
import { ref } from 'vue'
import Menu from './Menu.vue'

const meta = {
  title: 'Components/Overlays/Menu',
  component: Menu,
  args: {
    label: 'File actions',
    items: [
      { value: 'copy', label: 'Copy', groupTitle: 'Edit', metaLabel: '⌘C' },
      { value: 'paste', label: 'Paste', disabled: true },
      { value: 'rename', label: 'Rename', dividerBefore: true },
      { value: 'hidden', label: 'Hidden', hidden: true },
    ],
    onSelect: fn(),
  },
} satisfies Meta<typeof Menu>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    const trigger = canvas.getByRole('button', { name: 'File actions' })
    trigger.focus()
    await userEvent.keyboard('{ArrowDown}')
    const menu = await within(canvasElement.ownerDocument.body).findByRole('menu')
    await expect(within(menu).queryByRole('menuitem', { name: 'Hidden' })).not.toBeInTheDocument()
    await waitFor(() => expect(menu).toHaveFocus())
    await userEvent.keyboard('{ArrowDown}')
    await waitFor(() => expect(within(menu).getByRole('menuitem', { name: 'Rename' })).toHaveAttribute('data-highlighted'))
    await userEvent.keyboard('{Enter}')
    await expect(args.onSelect).toHaveBeenCalledWith(expect.objectContaining({ value: 'rename' }))
    await waitFor(() => expect(trigger).toHaveFocus())
  },
}

export const ColorSurface: Story = {
  args: {
    align: 'start',
    label: 'Color surface',
    items: [{ value: 'hls', label: 'HLS' }, { value: 'rgb', label: 'RGB surface' }],
  },
  render: args => ({
    components: { Menu },
    setup: () => ({ args, selected: ref('hls') }),
    template: '<Menu v-bind="args" :selected-value="selected" @select="selected = $event.value" />',
  }),
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Color surface' }))
    const menu = await within(canvasElement.ownerDocument.body).findByRole('menu')
    const hls = within(menu).getByRole('menuitem', { name: 'HLS' })
    await expect(hls).toHaveAttribute('aria-current', 'true')
    await waitFor(() => expect(menu).toHaveFocus())
    await expect(menu).toHaveStyle({ outlineStyle: 'none' })
    await expect(hls).toHaveStyle({ outlineStyle: 'none' })
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'RGB surface' }))
    await expect(args.onSelect).toHaveBeenCalledWith(expect.objectContaining({ value: 'rgb' }))
  },
}
