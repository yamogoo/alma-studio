import { createApp, h, ref } from 'vue'
import { AlmaThemeProvider, Direction, Button, Dialog, Select, defineTheme } from '@alma-tokens/alma-ui'

interface Fixture {
  examples: {
    cases: { id: string, name: string, controlled: boolean }[]
    description: string
    nested: { label: string, initial: string }
    items: { label: string, value: string, disabled?: boolean }[]
  }
  controlSurface: { revision: 51, intents: string[], inputIntents: string[] }
}
export const events: string[] = []
let app: ReturnType<typeof createApp>
export function mount({ examples, controlSurface }: Fixture) {
  const theme = defineTheme({ name: 'Dialog pair', controlSurface })
  const values = examples.cases.map(() => ref(examples.nested.initial))
  const opened = examples.cases.map(() => ref(false))
  app = createApp({ render: () => h(AlmaThemeProvider, { theme, mode: 'dark' }, () =>
    examples.cases.map(({ id, name, controlled }, i) => {
      const dir = i ? 'rtl' : 'ltr'
      return h(Direction, { dir, key: id, locale: i ? 'ar' : 'en' }, () =>
        h('section', { id, dir, 'data-theme': 'light', 'data-density': 'default' }, [
          h(Dialog, {
            title: name, description: examples.description,
            ...(controlled && { open: opened[i].value }),
            'onUpdate:open': (next: boolean) => {
              events.push(next ? 'dialog.open' : 'dialog.close')
              opened[i].value = next
            },
          }, {
            trigger: () => h(Button, { intent: 'neutral', size: 'md', treatment: 'solid' }, () => name),
            default: () => h(Select, {
              label: examples.nested.label, items: examples.items, modelValue: values[i].value,
              'onUpdate:modelValue': (next: string) => { events.push(next); values[i].value = next },
              onOpen: () => events.push('list.open'), onClose: () => events.push('list.close'),
            }),
          }),
        ]))
    })) })
  app.mount('#app')
}
export function dispose() { app.unmount() }
