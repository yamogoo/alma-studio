import { createApp, h, ref } from 'vue'
import { AlmaThemeProvider, Avatar, Sidebar, SidebarContainer, Tag, Button, Item, ListItem, Panel, Separator, defineTheme } from '@alma-tokens/alma-ui'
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
  function sidebar(intent: CompositionIntent) {
    return h(Sidebar, { compositionIntent: intent, id: 'rail-' + intent }, () =>
      h(SidebarContainer, {}, () => [
        h(Tag, { count: 19, status: 'error' }),
        h(Avatar, { label: 'Profile', tone: 'accent', initials: 'P' }),
      ]))
  }
  createApp({ render: () => h(AlmaThemeProvider, { theme, mode: 'light' },
    () => [panel('primary'), panel('inverse'), sidebar('primary'), sidebar('inverse')]) }).mount('#app')
}
