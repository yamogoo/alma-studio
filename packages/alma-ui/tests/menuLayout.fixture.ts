import { createApp, h, type VNode } from 'vue'
import { MenuContainer, MenuStack, MenuSectionHeader, MenuItem, SidebarSeparator } from '@alma-tokens/alma-ui'

export function mount() {
  // Exercise the standalone layout aliases beyond the depth of the reference.
  function branch(depth: number): VNode {
    return h(MenuContainer, { nested: depth > 0 }, () => h(MenuStack, {}, () => [
      h(MenuItem, { label: String(depth) }),
      depth < 8 ? branch(depth + 1) : null,
    ]))
  }
  createApp({ render: () => [
    h(MenuSectionHeader, { title: 'Navigation' }),
    branch(0),
    h(SidebarSeparator, { insetInline: 'md' }),
  ] }).mount('#app')
}
