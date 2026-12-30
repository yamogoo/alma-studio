import { createApp, h, reactive } from 'vue'
import { AlmaThemeProvider, Input, defineTheme } from '@alma-tokens/alma-ui'
import type { InputProps } from '../src/contracts/input'

interface Fixture {
  examples: (InputProps & { id: string, label: string, controlled?: boolean, readOnly?: boolean,
    validation?: string, state?: string })[]
  controlSurface: { revision: 51, intents: string[], inputIntents: string[] }
}
export function mount({ examples, controlSurface }: Fixture) {
  const theme = defineTheme({ name: 'Input pair', controlSurface })
  const values = reactive<Record<string, string>>({})
  const changes = reactive<Record<string, number>>({})
  createApp({ render: () => h(AlmaThemeProvider, { theme, mode: 'light' }, () => [
    h('button', { id: 'before' }, 'Before'),
    ...examples.map(({ id, label, controlled, readOnly, validation, state, ...props }) => h(Input, {
      ...props, id, key: id, readonly: readOnly, 'aria-label': label, placeholder: label,
      'data-state': state, 'data-static-state': state ? 'true' : undefined,
      disabled: props.disabled || state === 'disabled',
      invalid: validation === 'invalid', warning: validation === 'warning',
      info: validation === 'info', success: validation === 'success',
      modelValue: controlled ? values[id] ?? '' : undefined, 'data-changes': changes[id] ?? 0,
      'onUpdate:modelValue': (next: string) => {
        if (controlled) values[id] = next
        changes[id] = (changes[id] ?? 0) + 1
      },
    }, id === 'title' ? { 'leading-slot': () => h('span', { 'aria-hidden': true }, '@') } : {})),
  ]) }).mount('#app')
}

export function standalone() {
  createApp({ render: () => h(Input, { disabled: true, 'aria-label': 'Standalone' }) }).mount('#app')
}
