import { mount, enableAutoUnmount } from '@vue/test-utils'
import { afterEach, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import {
  Button, Checkbox, Container, Inline, Item, ItemContainer, ItemContent, ItemControl, ItemControlContainer,
  ItemInfo, List, ListContainer, ListGroup, ListItem, ListSectionHeader, ListSeparator, ListStack, Panel,
  PanelContainer, Separator, Sidebar, SidebarContainer, Stack, Surface,
} from '../index'

enableAutoUnmount(afterEach)

it('derives visible sibling positions across sections, groups, keyed moves and standalone previews', async () => {
  const keys = ref(['a', 'b', 'c'])
  const hidden = ref('')
  const row = (key: string) => h(ListItem, { key, hidden: hidden.value === key, arrangement: 'joined', position: 'last' }, () => key)
  const tree = mount(() => h(List, {}, () => h(ListStack, { gap: 'none' }, () => [
    ...keys.value.map(row), h(Separator), row('d'), h(ListSectionHeader, { title: 'Group' }), row('e'),
    h(ListGroup, {}, () => [row('f'), row('g')]), h(ListSeparator), row('h'),
  ])))
  const positions = async () => {
    await nextTick()
    await Promise.resolve()
    return tree.findAll('[data-list-row]:not([hidden])').map(node => node.text() + ':' + node.attributes('data-position'))
  }
  const rest = ['d:single', 'e:single', 'f:first', 'g:last', 'h:single']
  expect(await positions()).toEqual(['a:first', 'b:middle', 'c:last', ...rest])
  hidden.value = 'a'
  expect(await positions()).toEqual(['b:first', 'c:last', ...rest])
  keys.value = ['c', 'a', 'x', 'b']
  expect(await positions()).toEqual(['c:first', 'x:middle', 'b:last', ...rest])
  keys.value = ['b']
  expect(await positions()).toEqual(['b:single', ...rest])
  const preview = mount(ListItem, { props: { position: 'middle', arrangement: 'joined' } })
  expect(preview.attributes('data-position')).toBe('middle')
  await preview.setProps({ position: 'first' })
  expect(preview.attributes('data-position')).toBe('first')
})

it('reuses the surface, inline, stack and logical bounds without phantom controls', async () => {
  const actions = ref(false)
  const wrapper = mount(() => h(Sidebar, { dir: 'rtl' }, {
    header: () => h(ListSectionHeader, { title: 'Sidebar' }),
    default: () => h(SidebarContainer, {}, () => h(Panel, { treatment: 'outline' }, () =>
      h(PanelContainer, { insetBlock: 'lg' }, () => h(List, {}, () =>
        h(ListContainer, { insetInlineStart: 'sm' }, () => h(ListStack, { gap: 'md' }, () =>
          h(ListItem, { arrangement: 'separate' }, {
            default: () => h(ItemContainer, { insetInline: 'xs' }, () =>
              h(ItemContent, {}, () => h(ItemInfo, { title: 'Title' }))),
            ...actions.value && {
              leading: () => h(ItemControl, { separated: true }, () => h(Checkbox, { 'aria-label': 'Select' })),
              trailing: () => h(ItemControl, { insetInline: 'none' }, () =>
                ['Open', 'Save'].map(label => h(Button, {}, () => label))),
            },
          }))))))),
  }))
  expect(wrapper.get('h3').text()).toBe('Sidebar')
  expect(wrapper.getComponent(ListStack).getComponent(Stack).element.style.gap).toContain('spacing-7')
  expect(wrapper.getComponent(PanelContainer).element.style.paddingBlockStart).toContain('spacing-9')
  expect(wrapper.getComponent(ListContainer).element.style.paddingInlineStart).toContain('spacing-4')
  const item = wrapper.getComponent(ListItem)
  expect(item.getComponent(Item).getComponent(Surface).attributes('data-panel-treatment')).toBe('transparent')
  expect(item.getComponent(ItemContainer).element.style.paddingInlineStart).toContain('spacing-2')
  expect(item.getComponent(Inline).element.children).toHaveLength(1)
  actions.value = true
  await nextTick()
  expect(item.getComponent(Inline).element.children).toHaveLength(3)
  const [leading, trailing] = item.findAllComponents(ItemControlContainer)
  expect(leading.getComponent(Container).element.style.justifyContent).toBe('center')
  expect(leading.attributes('data-control')).toBe('leading')
  expect(trailing.attributes('data-control')).toBe('trailing')
  expect(leading.attributes('data-separated')).toBe('true')
  expect(trailing.element.style.paddingInlineStart).toBe('0px')
  expect(item.findAll('button')).toHaveLength(2)
  expect(item.get('input').attributes('aria-label')).toBe('Select')
  expect(item.attributes('tabindex')).toBeUndefined()
})
