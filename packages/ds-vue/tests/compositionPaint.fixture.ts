import { createApp, h, ref } from 'vue'
import { AlmaThemeProvider, Button, Item, ListItem, Panel, Separator, defineTheme } from '@alma-tokens/ds-vue'
import type { CompositionIntent } from '@alma-tokens/tokens/recipe-facets'

export const local = ref<CompositionIntent>()
export function mount(intents: string[], cards: string[]) {
  const theme = defineTheme({
    name: 'Composition paint',
    controlSurface: { revision: 51, intents, separator: 'surface' },
    cardSurface: { revision: 51, intents: cards },
  })
  function panel(intent: CompositionIntent) {
    return h(Panel, { compositionIntent: intent, id: intent }, () => [
      h(ListItem, { treatment: 'solid', compositionIntent: local.value ?? intent }, () => [
        h(Button, { intent: 'neutral' }, () => 'Action'),
        h(Separator),
      ]),
      h(Item, { treatment: 'solid', compositionIntent: intent }, () => 'Sibling'),
      h(Item, { treatment: 'solid' }, () => 'Unbound'),
    ])
  }
  createApp({ render: () => h(AlmaThemeProvider, { theme, mode: 'light' },
    () => [panel('primary'), panel('inverse')]) }).mount('#app')
}
