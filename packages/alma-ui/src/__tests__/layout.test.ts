import { dsPrefix } from '@alma-tokens/tokens/prefix'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import {
  AccordionSection,
  AlmaThemeProvider,
  AspectRatio,
  Card,
  Container,
  Content,
  Direction,
  Field,
  Footer,
  Form,
  Group,
  GroupHeader,
  Inline,
  Inset,
  Layout,
  List,
  ListItem,
  PageTransition,
  PreviewArea,
  Resizable,
  ScrollView,
  Section,
  SectionHeader,
  Separator,
  Sidebar,
  Skeleton,
  Slider,
  Spacer,
  Stack,
  Surface,
  SurfaceHeader,
  ValuesGroup,
} from '../index'

enableAutoUnmount(afterEach)

it('Group lays out the default slot without wrappers and updates all three axes', async () => {
  const wrapper = mount(Group, {
    slots: { default: () => [h('span', 'One'), h('button', 'Two')] },
  })
  expect(wrapper.classes()).toContain(`${dsPrefix}-group`)
  expect(wrapper.attributes()).toMatchObject({
    'data-orientation': 'vertical', 'data-gap': 'md', 'data-width-strategy': 'fill',
  })
  const children = Array.from<Element>(wrapper.element.children)
  expect(children.map(child => child.textContent)).toEqual(['One', 'Two'])
  await wrapper.setProps({ orientation: 'horizontal', gap: 'none', widthStrategy: 'auto' })
  expect(wrapper.attributes()).toMatchObject({
    'data-orientation': 'horizontal', 'data-gap': 'none', 'data-width-strategy': 'auto',
  })
  expect(wrapper.element.lastElementChild).toBe(children[1])
})

it('Group restores nested theme defaults when explicit props are removed', async () => {
  const explicit = ref(true)
  const wrapper = mount({
    render: () => h(AlmaThemeProvider, { overrides: { components: {
      Group: { defaults: { orientation: 'horizontal', gap: 'sm', widthStrategy: 'auto' } },
    } } }, () => h(AlmaThemeProvider, { overrides: { components: {
      Group: { defaults: { gap: 'lg' } },
    } } }, () => h(Group, explicit.value ? { orientation: 'vertical', gap: 'none', widthStrategy: 'fill' } : {}))),
  })
  const group = wrapper.get(`.${dsPrefix}-group`)
  expect(group.attributes()).toMatchObject({
    'data-orientation': 'vertical', 'data-gap': 'none', 'data-width-strategy': 'fill',
  })
  explicit.value = false
  await nextTick()
  expect(group.attributes()).toMatchObject({
    'data-orientation': 'horizontal', 'data-gap': 'lg', 'data-width-strategy': 'auto',
  })
})

it('Layout maps semantic spacing, alignment and responsive dimensions into logical styles', async () => {
  const wrapper = mount(Layout, {
    props: {
      as: 'main',
      orientation: 'horizontal',
      widthMode: 'container',
      heightMode: 'container',
      gap: 'sm',
      spacingLeft: true,
      spacingRight: false,
      alignItems: 'center',
    },
    slots: { default: 'Content' },
  })
  const { style } = wrapper.element
  expect(wrapper.element.tagName).toBe('MAIN')
  expect(wrapper.text()).toBe('Content')
  expect(style.display).toBe('flex')
  expect(style.flexDirection).toBe('row')
  expect(style.inlineSize).toBe('100%')
  expect(style.blockSize).toBe('100%')
  expect(style.gap).toBe(`var(--${dsPrefix}-sizing-spacing-4)`)
  expect(style.paddingInlineStart).toBe(`var(--${dsPrefix}-sizing-spacing-7)`)
  expect(style.paddingInlineEnd).toBe('0px')
  await wrapper.setProps({
    layoutMode: 'grid',
    gridTemplate: 'auto / 1fr 2fr',
    widthMode: 'content',
  })
  expect(style.display).toBe('grid')
  expect(style.gridTemplate).toBe('auto / 1fr 2fr')
  expect(style.inlineSize).toBe('fit-content')
})

it('Container and Content set distinct width policies while preserving nested slots', () => {
  const wrapper = mount(Container, {
    slots: { default: () => h(Content, null, { default: () => 'Nested content' }) },
  })
  expect(wrapper.element.style.inlineSize).toBe('100%')
  const content = wrapper.get<HTMLElement>(`.${dsPrefix}-content`)
  expect(content.element.style.inlineSize).toBe('fit-content')
  expect(content.text()).toBe('Nested content')
})

it('Inset uses axis defaults and individual overrides independently', async () => {
  const wrapper = mount(Inset, {
    props: { horizontal: 'sm', vertical: true, left: false, top: 'lg' },
    slots: { default: 'Inside' },
  })
  const { style } = wrapper.element
  expect(style.paddingInlineStart).toBe('0px')
  expect(style.paddingInlineEnd).toBe(`var(--${dsPrefix}-sizing-spacing-4)`)
  expect(style.paddingBlockStart).toBe(`var(--${dsPrefix}-sizing-spacing-9)`)
  expect(style.paddingBlockEnd).toBe(`var(--${dsPrefix}-sizing-spacing-7)`)
  await wrapper.setProps({ left: undefined, top: undefined })
  expect(style.paddingInlineStart).toBe(`var(--${dsPrefix}-sizing-spacing-4)`)
  expect(style.paddingBlockStart).toBe(`var(--${dsPrefix}-sizing-spacing-7)`)
})

it('Inline, Stack and Spacer preserve alignment, numeric gaps and logical direction', async () => {
  const inline = mount(Inline, {
    props: { justifyContent: 'space-between', alignItems: 'center' },
    slots: { default: 'Inline' },
  })
  expect(inline.element.style.justifyContent).toBe('space-between')
  expect(inline.element.style.alignItems).toBe('center')
  const stack = mount(Stack, {
    props: { gap: 8 },
    slots: { default: () => h(Spacer, { orientation: 'vertical', fluidDirection: 'both' }) },
  })
  expect(stack.element.style.gap).toBe('8px')
  expect(stack.get(`.${dsPrefix}-spacer`).attributes()).toMatchObject({
    'data-direction': 'both',
    'aria-hidden': 'true',
  })
  await stack.setProps({ gap: 16 })
  expect(stack.element.style.gap).toBe('16px')
})

it('Field associates its label with the group and passes it to a nested Slider reactively', async () => {
  const wrapper = mount(Field, { props: { label: 'Opacity' }, slots: { default: () => h(Slider) } })
  const id = wrapper.attributes('aria-labelledby')
  expect(wrapper.get(`.${dsPrefix}-field__label`).attributes('id')).toBe(id)
  expect(wrapper.get('input').attributes('aria-label')).toBe('Opacity')
  await wrapper.setProps({ label: 'Brightness' })
  expect(wrapper.get('input').attributes('aria-label')).toBe('Brightness')
})

it('Section, SectionHeader and SurfaceHeader keep headings, descriptions and action slots', () => {
  const wrapper = mount(Section, {
    props: { as: 'article', layout: 'content', spacingTop: true },
    slots: {
      default: () =>
        h(
          SurfaceHeader,
          { title: 'Workspace', subtitle: 'Settings' },
          { actions: () => h('button', 'Edit') },
        ),
    },
  })
  expect(wrapper.element.tagName).toBe('ARTICLE')
  expect(wrapper.attributes('data-spacing-top')).toBe('true')
  expect(wrapper.getComponent(SectionHeader).get('h3').text()).toBe('Workspace')
  expect(wrapper.get('p').text()).toBe('Settings')
  expect(wrapper.get('button').text()).toBe('Edit')
})

it('AccordionSection converts expanded boolean changes and supports static sections', async () => {
  const wrapper = mount(AccordionSection, {
    props: { title: 'Details', defaultExpanded: false },
    slots: { default: 'Panel' },
    attachTo: document.body,
  })
  expect(wrapper.get('button').attributes('aria-expanded')).toBe('false')
  wrapper.get('button').element.focus()
  await wrapper.get('button').trigger('click')
  expect(wrapper.emitted('update:expanded')).toEqual([[true]])
  await wrapper.setProps({ expanded: false })
  expect(wrapper.get('button').attributes('aria-expanded')).toBe('false')
  await wrapper.setProps({ expandable: false })
  expect(wrapper.get('h3').text()).toBe('Details')
  expect(wrapper.text()).toContain('Panel')
  expect(wrapper.find('button').exists()).toBe(false)
})

it('GroupHeader uses its fallback skeleton and ValuesGroup hides decorative icons from assistive technology', async () => {
  const header = mount(GroupHeader, { props: { align: 'end' } })
  expect(header.findComponent(Skeleton).exists()).toBe(true)
  await header.setProps({ title: 'or' })
  expect(header.text()).toBe('or')
  expect(header.findComponent(Skeleton).exists()).toBe(false)
  expect(header.attributes('data-align')).toBe('end')
  const group = mount(ValuesGroup, { slots: { default: 'Value', icon: '<span>★</span>' } })
  expect(group.get(`.${dsPrefix}-values-group__icon`).attributes('aria-hidden')).toBe('true')
  expect(group.get(`.${dsPrefix}-values-group__content`).text()).toBe('Value')
})

it('List renders items with divider and alignment attributes', () => {
  const wrapper = mount(List, {
    slots: {
      default: () =>
        h(
          ListItem,
          { orientation: 'horizontal', divider: true, justifyContent: 'space-between' },
          { default: () => 'Item' },
        ),
    },
  })
  const item = wrapper.get<HTMLElement>(`.${dsPrefix}-list-item`)
  expect(item.attributes()).toMatchObject({
    'data-orientation': 'horizontal',
    'data-divider': 'true',
  })
  expect(item.element.style.justifyContent).toBe('space-between')
  expect(item.text()).toBe('Item')
})

it('Sidebar supports numeric and CSS widths with separate footer content', async () => {
  const wrapper = mount(Sidebar, {
    props: { width: 240, divider: true },
    slots: { default: 'Navigation', bottom: 'Settings' },
  })
  expect(wrapper.element.style.width).toBe('240px')
  expect(wrapper.get(`.${dsPrefix}-sidebar__main`).text()).toBe('Navigation')
  expect(wrapper.get(`.${dsPrefix}-sidebar__bottom`).text()).toBe('Settings')
  await wrapper.setProps({ width: '20rem' })
  expect(wrapper.element.style.width).toBe('20rem')
})

it('Form and Footer expose grouping semantics and divider options', () => {
  const form = mount(Form, {
    props: { layout: 'pair', label: 'Details' },
    slots: { default: 'Fields' },
  })
  expect(form.attributes()).toMatchObject({
    role: 'group',
    'aria-label': 'Details',
    'data-layout': 'pair',
  })
  const footer = mount(Footer, { props: { divider: false }, slots: { default: 'Actions' } })
  expect(footer.element.tagName).toBe('FOOTER')
  expect(footer.attributes('data-divider')).toBe('false')
  expect(footer.text()).toBe('Actions')
})

it('Separator and Direction expose orientation and locale through semantic attributes', async () => {
  const wrapper = mount(Direction, {
    props: { dir: 'rtl', locale: 'ar' },
    slots: { default: () => h(Separator, { orientation: 'vertical' }) },
  })
  expect(wrapper.get('[dir=rtl]').attributes('lang')).toBe('ar')
  expect(wrapper.get('[role=separator]').attributes('aria-orientation')).toBe('vertical')
  await wrapper.setProps({ dir: 'ltr', locale: 'en' })
  expect(wrapper.get('[dir=ltr]').attributes('lang')).toBe('en')
})

it('AspectRatio falls back safely for invalid values and updates valid ratios', async () => {
  const wrapper = mount(AspectRatio, { props: { ratio: 0 }, slots: { default: 'Image' } })
  expect(wrapper.element.style.aspectRatio).toBe('1')
  await wrapper.setProps({ ratio: 16 / 9 })
  expect(Number(wrapper.element.style.aspectRatio)).toBeCloseTo(16 / 9)
  await wrapper.setProps({ ratio: Infinity })
  expect(wrapper.element.style.aspectRatio).toBe('1')
})

it('ScrollView exposes an accessible focusable region and its scroll direction', async () => {
  const wrapper = mount(ScrollView, {
    props: { label: 'Results', direction: 'both', hideScrollbar: true },
    slots: { default: 'Results' },
  })
  expect(wrapper.attributes()).toMatchObject({
    role: 'region',
    tabindex: '0',
    'aria-label': 'Results',
    'data-direction': 'both',
    'data-hide-scrollbar': 'true',
  })
  await wrapper.setProps({ direction: 'horizontal', overscrollBehavior: 'none' })
  expect(wrapper.attributes('data-direction')).toBe('horizontal')
  expect(wrapper.element.style.overscrollBehavior).toBe('none')
})

it('Resizable renders both panels and an accessible resize handle with the supplied orientation', async () => {
  const wrapper = mount(Resizable, {
    props: { label: 'Resize preview', orientation: 'horizontal', size: [30, 70], firstMin: 20 },
    slots: { first: 'Left', second: 'Right' },
    attachTo: document.body,
  })
  expect(wrapper.findAll(`.${dsPrefix}-resizable__panel`).map((panel) => panel.text())).toEqual([
    'Left',
    'Right',
  ])
  const handle = wrapper.get('[role=separator]')
  expect(handle.attributes('aria-label')).toBe('Resize preview')
  await wrapper.setProps({ orientation: 'vertical' })
  expect(wrapper.attributes('data-orientation')).toBe('vertical')
})

it('Surface, Card and PreviewArea preserve slot content, root semantics and sizing', async () => {
  const card = mount(Card, { slots: { default: 'Card content' } })
  expect(card.text()).toBe('Card content')
  const surface = mount(Surface, {
    props: { as: 'section', disabled: true },
    slots: { default: () => h(PreviewArea, { size: 'none' }, { default: () => 'Preview' }) },
  })
  expect(surface.element.tagName).toBe('SECTION')
  expect(surface.attributes('data-disabled')).toBe('true')
  expect(surface.get(`.${dsPrefix}-preview-area`).attributes('data-size')).toBe('none')
  expect(surface.text()).toBe('Preview')
  await surface.setProps({ disabled: false })
  expect(surface.attributes('data-disabled')).toBe('false')
})

it('PageTransition derives axis offsets, clamps duration and keeps content visible without motion', async () => {
  const wrapper = mount(PageTransition, {
    props: { direction: 'back', axis: 'y', ready: false, duration: -20 },
    slots: { default: 'Page' },
  })
  const { style } = wrapper.element
  expect(style.getPropertyValue('--page-enter-x')).toBe('0%')
  expect(style.getPropertyValue('--page-enter-y')).toBe('-100%')
  expect(style.getPropertyValue('--page-duration')).toBe('0ms')
  expect(wrapper.text()).toBe('Page')
  await wrapper.setProps({ direction: 'forward', axis: 'x', duration: 150 })
  expect(style.getPropertyValue('--page-enter-x')).toBe('100%')
  expect(style.getPropertyValue('--page-enter-y')).toBe('0%')
  expect(style.getPropertyValue('--page-duration')).toBe('150ms')
})

it('resolves inherited presets, axis and edge insets without losing zero', async () => {
  const panel = mount(Container, { props: {
    preset: 'custom', presets: { custom: { extends: 'panel', insetBlock: 'md' } },
    insetInline: 'lg', insetInlineEnd: 0, insetBlockStart: 'sm',
  } })
  const style = panel.element.style
  expect(style.paddingInlineStart).toBe('var(--alma-sizing-spacing-9)')
  expect(style.paddingInlineEnd).toBe('0px')
  expect(style.paddingBlockStart).toBe('var(--alma-sizing-spacing-4)')
  expect(style.paddingBlockEnd).toBe('var(--alma-sizing-spacing-7)')
  await panel.setProps({ inset: 'none', insetBlockStart: 'default' })
  expect(style.paddingBlockStart).toBe('0px')
  expect(style.paddingBlockEnd).toBe('0px')
})

it('shares logical spacing and direction across layout primitives', () => {
  const row = mount(Inline, { attrs: { dir: 'rtl' }, props: {
    reverse: true, wrap: true, gap: 'md', rowGap: 'xs', justify: 'end', insetInlineStart: 'spacing/4',
  } })
  expect(row.element.style.flexDirection).toBe('row-reverse')
  expect(row.element.style.justifyContent).toBe('end')
  expect(row.element.style.flexWrap).toBe('wrap')
  expect(row.element.style.paddingInlineStart).toBe('var(--alma-sizing-spacing-4)')
  expect(row.element.style.rowGap).toBe('var(--alma-sizing-spacing-2)')
})

it('applies shared surface recipes, platform settings with explicit values last', async () => {
  const panel = mount(Container, { props: {
    platform: 'mobile', preset: 'sheet', presets: { sheet: { extends: 'panel',
      platforms: { mobile: { borderRecipe: 'separator' } }, compact: { inset: 'sm' } } },
  } })
  expect(panel.attributes('data-surface')).toBe('panel')
  expect(panel.attributes('data-border')).toBe('separator')
  await panel.setProps({ surface: 'none', borderRecipe: 'none' })
  expect(panel.attributes('data-surface')).toBe('none')
  expect(panel.attributes('data-border')).toBe('none')
  expect(mount(Stack, { props: { wrap: true } }).element.style.flexWrap).toBe('wrap')
})
