import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, within, waitFor } from 'storybook/test'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import Dialog from './Dialog.vue'
import Button from '../../actions/button/Button.vue'
import Tooltip from '../tooltip/Tooltip.vue'
import Popover from '../popover/Popover.vue'
import HistoryPanel from '../../navigation/history-panel/HistoryPanel.vue'

const meta = {
  title: 'Components/Overlays/Runtime scopes',
  component: Dialog,
  args: {title:'Scoped dialog'},
  parameters: { controls: { disable: true } },
} satisfies Meta<typeof Dialog>
export default meta

export const Nested: StoryObj<typeof meta> = {
  render: () => ({
    components: { Button, Dialog, Tooltip, Popover, HistoryPanel },
    template: `
      <div data-testid="reference-light" data-theme="light" data-density="comfortable">
        <Button intent="accent" treatment="solid">Light reference</Button>
      </div>
      <div data-testid="reference-dark" data-theme="dark" data-density="compact">
        <Button intent="accent" treatment="solid">Dark reference</Button>
        <HistoryPanel size="sm" :can-undo="true" />
        <section data-testid="inner" data-theme="light" data-density="comfortable">
          <Button intent="accent" treatment="solid">Nested light</Button>
          <Dialog title="Scoped dialog">
            <template #trigger><Button>Open scoped dialog</Button></template>
            <p>Dialog inherits local tokens.</p>
          </Dialog>
          <Tooltip text="Scoped tooltip" :open-on-click="true"><Button>Open scoped tooltip</Button></Tooltip>
          <Popover title="Scoped popover"><template #trigger><Button>Open scoped popover</Button></template>Popover content</Popover>
        </section>
      </div>`,
  }),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const document = canvasElement.ownerDocument
    const root = document.documentElement
    const previousTheme = root.getAttribute('data-theme')
    const token = (element: Element, name: string) => getComputedStyle(element).getPropertyValue(`--${dsPrefix}-${name}`).trim()
    const light = canvas.getByTestId('reference-light')
    const dark = canvas.getByTestId('reference-dark')
    const inner = canvas.getByTestId('inner')
    const background = 'color-dialog-bg'
    const height = 'sizing-archetype-control-md-height'
    const componentColor = 'color-button-bg'
    const probe = () => {
      expect(token(inner, background)).toBe(token(light, background))
      expect(token(inner, componentColor)).toBe(token(light, componentColor))
      expect(token(inner, height)).toBe(token(light, height))
      expect(token(inner, background)).not.toBe(token(dark, background))
      expect(token(inner, height)).not.toBe(token(dark, height))
    }
    try {
      probe()
      const undoGlyph = canvas.getByRole('button', {name:'Undo'}).querySelector('svg')!
      expect(undoGlyph.getBoundingClientRect().width).toBeGreaterThanOrEqual(12)
      const nestedButton = canvas.getByRole('button', { name: 'Nested light' })
      const referenceButton = canvas.getByRole('button', { name: 'Light reference' })
      expect(getComputedStyle(nestedButton).backgroundColor).toBe(getComputedStyle(referenceButton).backgroundColor)
      expect(getComputedStyle(nestedButton).height).toBe(getComputedStyle(referenceButton).height)
      inner.setAttribute('data-theme', 'dark')
      expect(token(inner, background)).toBe(token(dark, background))
      expect(token(inner, height)).toBe(token(light, height))
      inner.setAttribute('data-theme', 'light')
      inner.setAttribute('data-density', 'compact')
      expect(token(inner, height)).toBe(token(dark, height))
      expect(token(inner, background)).toBe(token(light, background))
      inner.setAttribute('data-density', 'comfortable')
      inner.setAttribute('data-density', 'default')
      const defaultScope = document.createElement('div')
      defaultScope.dataset.density = 'default'
      document.body.append(defaultScope)
      expect(token(inner, height)).toBe(token(defaultScope, height))
      defaultScope.remove()
      inner.setAttribute('data-density', 'comfortable')
      // A scoped semantic override must rebind the global Dialog alias.
      inner.style.setProperty(`--${dsPrefix}-color-modal-bg`, 'rgb(21, 42, 63)')
      expect(token(inner, background)).toBe('rgb(21, 42, 63)')
      await userEvent.click(canvas.getByRole('button', { name: 'Open scoped dialog' }))
      const dialog = await within(document.body).findByRole('dialog', { name: 'Scoped dialog' })
      expect(inner.contains(dialog)).toBe(true)
      expect(token(dialog, background)).toBe('rgb(21, 42, 63)')
      expect(token(dialog, height)).toBe(token(inner, height))
      await userEvent.keyboard('{Escape}')
      await waitFor(() => expect(dialog).not.toBeInTheDocument())
      await userEvent.click(canvas.getByRole('button', { name: 'Open scoped tooltip' }))
      const tooltip = await within(document.body).findByRole('tooltip')
      expect(inner.contains(tooltip)).toBe(true)
      expect(token(tooltip, height)).toBe(token(inner, height))
      await userEvent.click(canvas.getByRole('button', { name: 'Open scoped popover' }))
      const popover = await canvas.findByText('Popover content')
      expect(inner.contains(popover)).toBe(true)
      expect(token(popover, height)).toBe(token(inner, height))
      inner.style.removeProperty(`--${dsPrefix}-color-modal-bg`)
      probe()
      root.dataset.theme = 'dark'
      probe()
      root.dataset.theme = 'light'
      probe()
    } finally {
      if (previousTheme === null) root.removeAttribute('data-theme')
      else root.setAttribute('data-theme', previousTheme)
    }
  },
}
