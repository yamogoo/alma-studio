import { createApp, h, ref, nextTick } from 'vue'
import { AlmaThemeProvider, Direction, Select, defineTheme } from '@alma-tokens/alma-ui'

interface Fixture {
  examples: {
    cases: { label: string, initial: string, controlled?: boolean, disabled?: boolean }[]
    items: { label: string, value: string, disabled?: boolean }[]
  }
  controlSurface: { revision: 51, intents: string[], inputIntents: string[] }
}
export const events: string[] = []
const dir = ref<'ltr' | 'rtl'>('ltr')
export async function direction(value: 'ltr' | 'rtl') {
  dir.value = value
  await nextTick()
}
export function mount({ examples, controlSurface }: Fixture) {
  const theme = defineTheme({ name: 'Select pair', controlSurface })
  const values = examples.cases.map(item => ref(item.initial))
  createApp({ render: () => h(AlmaThemeProvider, { theme, mode: 'dark' }, () =>
    h(Direction, { dir: dir.value, locale: dir.value === 'rtl' ? 'ar' : 'en' }, () =>
      h('section', { id: 'nested', 'data-theme': 'light' }, [
        h('button', { id: 'before' }, 'Before'),
        ...examples.cases.map(({ label, controlled, disabled, initial }, i) => h(Select, {
          label, key: label, items: examples.items, disabled, radiusStrategy: 'system',
          ...(controlled ? { modelValue: values[i].value } : { defaultValue: initial }),
          'onUpdate:modelValue': (next: string) => { events.push(next); values[i].value = next },
          onOpen: () => events.push('open'), onClose: () => events.push('close'),
        })),
        h('button', { id: 'after' }, 'After'),
      ]))) }).mount('#app')
}
