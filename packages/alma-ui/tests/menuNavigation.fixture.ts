import { createApp, h, ref, type VNode } from 'vue'
import { AlmaThemeProvider, Checkbox, Menu, MenuContainer, MenuStack, MenuItem, defineTheme } from '@alma-tokens/alma-ui'

export const selection = ref<string | number>('leaf')
export const moved = ref(false)
export const expanded = ref(true)
export function mount(intents: string[], cards: string[]) {
  const theme = defineTheme({
    name: 'Navigation',
    controlSurface: { revision: 51, intents, separator: 'surface' },
    cardSurface: { revision: 51, intents: cards },
  })
  function menu(nested: boolean, content: () => VNode[]): VNode {
    return h(Menu, { presentation: 'navigation', label: 'Navigation', selectedValue: selection.value,
      onNavigate: (value: string | number) => { selection.value = value } },
    () => h(MenuContainer, { nested }, () => h(MenuStack, {}, content)))
  }
  function branch(key: string, label: string, children?: () => VNode[]): VNode {
    return h(MenuItem, { key, label, value: key, 'data-key': key, defaultExpanded: true,
      disabled: key === 'disabled', compositionIntent: key === 'mid' ? 'inverse' : 'primary',
      ...(key === 'mid' && { expanded: expanded.value, 'onUpdate:expanded': (v: boolean) => { expanded.value = v } }),
    }, {
      ...(children && { children: () => menu(true, children) }),
      ...(key === 'leaf' && { trailing: () => h(Checkbox, { defaultValue: true, 'aria-label': 'Enable' }) }),
    })
  }
  const children = () => [branch('mid', moved.value ? 'Renamed' : 'Folder', () => [
    branch('lower', 'Other folder', () => [branch('leaf', 'Item')]),
  ])]
  createApp({ render: () => h(AlmaThemeProvider, { theme, mode: 'light' },
    () => menu(false, () => [
      branch('first', 'First', moved.value ? undefined : children), branch('disabled', 'Disabled'),
      branch('last', 'Last', moved.value ? children : undefined),
    ])) }).mount('#app')
}
