import { createApp, h } from 'vue'
import { AlmaThemeProvider, Button, defineTheme } from '@alma-tokens/alma-ui'
import type { ButtonContract } from '../src/contracts/button'

interface Fixture {
  examples: (ButtonContract & { id: string, label: string })[]
  controlSurface: { revision: 51, intents: string[], inputIntents: string[] }
}
export function mount({ examples, controlSurface }: Fixture) {
  const theme = defineTheme({ name: 'Button pair', controlSurface })
  createApp({ render: () => h(AlmaThemeProvider, { theme, mode: 'light' }, () => [
    h('button', { id: 'before' }, 'Before'),
    ...examples.map(({ id, label, ...props }) => h(Button, {
      ...props, id, key: id, onClick: (event: MouseEvent) => {
        const node = event.currentTarget as HTMLElement
        node.dataset.clicks = String(Number(node.dataset.clicks || 0) + 1)
      },
    }, {
      default: () => label,
      ...(id === 'submit' && { 'leading-slot': () => h('svg', { class: 'alma-button__icon', 'aria-hidden': true }) }),
    })),
  ]) }).mount('#app')
}
