import { dsPrefix } from '@alma-tokens/tokens/prefix'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import { h } from 'vue'
import {
  AlmaBrand,
  brandLogoIds,
  brandTitle,
  Attachment,
  Avatar,
  Bubble,
  Chart,
  Code,
  CodeBlock,
  Collapsible,
  ColorSwatch,
  Icon,
  Image,
  Kbd,
  Link,
  LogoThumbnail,
  Marker,
  Message,
  MessageScroller,
  MetaInfo,
  PalettePreview,
  PaletteStripItem,
  PaletteSwatch,
  RangeBar,
  ScaleBar,
  StaticField,
  Swatch,
  SwatchPreview,
  Table,
  Text,
  Trace,
  ValueField,
} from '../index'
import DataTable from '../components/data-display/table/DataTable.vue'

enableAutoUnmount(afterEach)

it('Text updates its disabled state, semantic element and typography token binding', async () => {
  const wrapper = mount(Text, {
    props: { as: 'p', variant: 'label-sm', color: 'secondary' },
    slots: { default: 'Label' },
  })
  expect(wrapper.element.tagName).toBe('P')
  expect(wrapper.text()).toBe('Label')
  expect(wrapper.attributes('data-color')).toBe('secondary')
  expect(wrapper.element.style.fontSize).toBe(`var(--${dsPrefix}-typography-label-sm-fontsize)`)
  await wrapper.setProps({ as: 'strong', disabled: true, variant: 'body-lg' })
  expect(wrapper.element.tagName).toBe('STRONG')
  expect(wrapper.attributes('data-disabled')).toBe('true')
  expect(wrapper.element.style.fontSize).toBe(`var(--${dsPrefix}-typography-body-lg-fontsize)`)
  await wrapper.setProps({ variant: 'subhead-sm' })
  expect(wrapper.element.style.fontSize).toBe(`var(--${dsPrefix}-typography-subhead-sm-fontsize)`)
  expect(wrapper.element.style.letterSpacing).toBe(`var(--${dsPrefix}-typography-subhead-sm-letterspacing)`)
  for (const removed of ['subhead-lg','subhead-md']) {
    await wrapper.setProps({ variant: removed as 'subhead-sm' })
    expect(wrapper.element.style.fontSize).toBe(`var(--${dsPrefix}-typography-subhead-sm-fontsize)`)
  }
})

it('AlmaBrand loads the selected Vue artwork with an accessible name or as decoration', async () => {
  const wrapper = mount(AlmaBrand)
  expect(wrapper.attributes()).toMatchObject({ 'data-logo': 'google_mark_default', 'aria-label': 'Google', role: 'img' })
  await vi.waitFor(() => expect(wrapper.find('svg').exists()).toBe(true))
  await wrapper.setProps({ logo: 'github_mark_monochrome', size: 20, decorative: true })
  expect(wrapper.attributes('aria-label')).toBeUndefined()
  expect(wrapper.attributes('aria-hidden')).toBe('true')
  expect(wrapper.attributes('data-size')).toBe('20')
  await vi.waitFor(() => expect(wrapper.find('svg').exists()).toBe(true))
  await wrapper.setProps({ logo: 'stripe_standard_default', decorative: false })
  await vi.waitFor(() => expect(wrapper.find('svg').exists()).toBe(true))
  expect(wrapper.attributes('aria-label')).toBe('Stripe')
  expect(brandLogoIds).not.toContain('stripe_mark_default')
  expect(brandTitle('githubActions_mark_default')).toBe('GitHub Actions')
})

it('Image shows a thumbnail until the source loads and restores it on error or removal', async () => {
  const wrapper = mount(Image)
  expect(wrapper.attributes()).toMatchObject({ 'data-layout': 'thumbnail', 'data-fit': 'cover', 'data-size': 'md' })
  expect(wrapper.find('img').exists()).toBe(false)
  expect(wrapper.get('svg').attributes('aria-hidden')).toBe('true')

  await wrapper.setProps({ src: '/missing.png', alt: 'Lake Geneva' })
  expect(wrapper.get('img').attributes('alt')).toBe('Lake Geneva')
  await wrapper.get('img').trigger('error')
  expect(wrapper.find('img').exists()).toBe(false)
  expect(wrapper.get('svg').attributes()).toMatchObject({ role: 'img', 'aria-label': 'Lake Geneva' })

  await wrapper.setProps({ src: '/lake.png', size: 'lg', layout: 'wide', fit: 'contain' })
  await wrapper.get('img').trigger('load')
  expect(wrapper.find('svg').exists()).toBe(false)
  expect(wrapper.attributes()).toMatchObject({ 'data-layout': 'wide', 'data-fit': 'contain', 'data-size': 'lg' })
  await wrapper.setProps({ src: undefined })
  expect(wrapper.find('img').exists()).toBe(false)
  expect(wrapper.get('svg').attributes('aria-label')).toBe('Lake Geneva')
})

it('Icon and LogoThumbnail expose accessible image names only when labelled', async () => {
  const icon = mount(Icon, { props: { name: 'check', size: 20 } })
  expect(icon.get('svg').attributes()).toMatchObject({
    width: '20',
    height: '20',
    'aria-hidden': 'true',
  })
  await icon.setProps({ label: 'Done', disabled: true })
  expect(icon.attributes()).toMatchObject({
    'aria-label': 'Done',
    role: 'img',
    'data-disabled': 'true',
  })
  expect(icon.attributes('aria-hidden')).toBeUndefined()
  const logo = mount(LogoThumbnail, { slots: { default: 'Logo' } })
  expect(logo.attributes('aria-hidden')).toBe('true')
  await logo.setProps({ label: 'Alma' })
  expect(logo.attributes()).toMatchObject({ 'aria-label': 'Alma', role: 'img' })
})

it('Link forwards native attributes and prevents disabled navigation and click handlers', async () => {
  const click = vi.fn((event: MouseEvent) => event.preventDefault())
  const wrapper = mount(Link, {
    props: { href: '/docs' },
    attrs: { target: '_blank', onClick: click },
    slots: { default: 'Docs' },
  })
  expect(wrapper.attributes()).toMatchObject({ href: '/docs', target: '_blank' })
  await wrapper.trigger('click')
  expect(click).toHaveBeenCalledOnce()
  await wrapper.setProps({ disabled: true })
  expect(wrapper.attributes('href')).toBeUndefined()
  expect(wrapper.attributes()).toMatchObject({ 'aria-disabled': 'true', tabindex: '-1' })
  await wrapper.trigger('click')
  expect(click).toHaveBeenCalledOnce()
})

it('Kbd and MetaInfo render contextual text and update the optional version', async () => {
  const key = mount(Kbd, { slots: { default: 'Ctrl+K' } })
  expect(key.element.tagName).toBe('KBD')
  expect(key.text()).toBe('Ctrl+K')
  const info = mount(MetaInfo, {
    props: { message: 'Alma', version: '1.2' },
    slots: { default: ' beta' },
  })
  expect(info.text()).toContain('Alma · 1.2')
  await info.setProps({ version: undefined })
  expect(info.text()).not.toContain('·')
  expect(info.text()).toContain('beta')
})

it('ValueField and StaticField preserve numeric zero, labels, alignment and optional inset', () => {
  const field = mount(ValueField, {
    props: { label: 'Opacity', value: 0, align: 'start', prominence: 'low' },
    slots: { leading: '<span>α</span>' },
  })
  expect(field.get(`.${dsPrefix}-value-field__label`).text()).toBe('Opacity')
  expect(field.get(`.${dsPrefix}-value-field__content`).text()).toContain('0')
  expect(field.get<HTMLElement>(`.${dsPrefix}-value-field__content`).element.style.textAlign).toBe('start')
  expect(field.attributes('data-prominence')).toBe('low')
  const staticField = mount(StaticField, {
    props: { value: 'Read only', spacingInline: false },
    slots: { leading: 'Icon' },
  })
  expect(staticField.attributes('data-inset')).toBe('false')
  expect(staticField.get(`.${dsPrefix}-value-field__leading`).text()).toBe('Icon')
  expect(staticField.text()).toContain('Read only')
})

it('Swatch clamps alpha and supports native interactive and decorative modes', async () => {
  const wrapper = mount(Swatch, {
    props: { hex: '#ff0000', alpha: 2, ariaLabel: 'Red', size: 'lg' },
  })
  expect(wrapper.attributes()).toMatchObject({
    role: 'img',
    'aria-label': 'Red',
    'data-size': 'lg',
  })
  expect(wrapper.get<HTMLElement>(`.${dsPrefix}-swatch > span`).element.style.opacity).toBe('1')
  await wrapper.setProps({ alpha: -2, interactive: true, disabled: true })
  expect(wrapper.element.tagName).toBe('BUTTON')
  expect(wrapper.attributes('disabled')).toBeDefined()
  expect(wrapper.get<HTMLElement>(`.${dsPrefix}-swatch > span`).element.style.opacity).toBe('0')
})

it('Swatch aliases inherit color, labels, size and optional dimensions', async () => {
  const color = mount(ColorSwatch, { props: { color: '#112233', alpha: 0.5 } })
  expect(color.attributes('data-size')).toBe('sm')
  expect(color.get<HTMLElement>(`.${dsPrefix}-swatch > span`).element.style.opacity).toBe('0.5')
  const palette = mount(PaletteSwatch, {
    props: { color: '#abc', name: 'Accent', size: 'grid', swatchSize: 32, maxSize: '40px' },
  })
  const swatch = palette.get<HTMLElement>(`.${dsPrefix}-swatch`)
  expect(swatch.attributes()).toMatchObject({
    'aria-label': 'Accent',
    'data-size': 'lg',
    tabindex: '0',
  })
  expect(swatch.element.style.width).toBe('32px')
  expect(swatch.element.style.maxWidth).toBe('40px')
  await palette.setProps({ swatchSize: -5 })
  expect(swatch.element.style.width).toBe('')
  const preview = mount(SwatchPreview, { props: { color: '#ffffff', name: 'White' } })
  expect(preview.get(`.${dsPrefix}-swatch`).attributes('aria-label')).toBe('White')
})

it('PaletteStripItem and PalettePreview render color names and emit the selected original item', async () => {
  const items = [
    { id: '1', name: 'accent/500', color: '#ff0000', state: 'active' },
    { id: '2', name: 'neutral/100', color: '#ffffff', label: 'White' },
  ]
  const palette = mount(PalettePreview, { props: { items, layout: 'grid', swatchSize: 36 } })
  const buttons = palette.findAll('button')
  expect(buttons.map((button) => button.text())).toEqual(['500', 'White'])
  expect(buttons[0]!.attributes('data-state')).toBe('active')
  expect(palette.element.style.getPropertyValue(`--${dsPrefix}-palette-swatch-size`)).toBe('36px')
  await buttons[1]!.trigger('click')
  expect(palette.emitted('select')).toEqual([[items[1]]])
  const strip = mount(PaletteStripItem, { props: { title: 'Default', items, selected: true } })
  expect(strip.attributes()).toMatchObject({ 'aria-label': 'Default', 'data-selected': 'true' })
  await strip.get('button').trigger('click')
  expect(strip.emitted('select')).toEqual([[items[0]]])
})

it('RangeBar clamps reversed and out-of-range endpoints and ScaleBar represents a single value', async () => {
  const range = mount(RangeBar, {
    props: { min: 10, max: 50, start: 70, end: 20, ariaLabel: 'Interval' },
  })
  expect(range.attributes()).toMatchObject({
    role: 'meter',
    'aria-label': 'Interval',
    'aria-valuemin': '10',
    'aria-valuemax': '50',
    'aria-valuetext': '20 to 50',
  })
  const fill = range.get<HTMLElement>(`.${dsPrefix}-meter__fill`)
  expect(fill.element.style.left).toBe('25%')
  expect(fill.element.style.width).toBe('75%')
  await range.setProps({ min: NaN, max: 0, start: NaN, end: 10 })
  expect(range.attributes('aria-valuetext')).toBe('0 to 1')
  const scale = mount(ScaleBar, { props: { min: 10, max: 50, value: 30 } })
  expect(scale.attributes('aria-valuetext')).toBe('10 to 30')
  expect(scale.get<HTMLElement>(`.${dsPrefix}-meter__fill`).element.style.width).toBe('50%')
})

it('Attachment gives progress an accessible name and replaces it with an error when needed', async () => {
  const wrapper = mount(Attachment, {
    props: { name: 'report.pdf', href: '/report.pdf', progress: 0.4, description: '240 KB' },
    slots: { actions: '<button>Remove</button>' },
  })
  expect(wrapper.get('a').attributes('href')).toBe('/report.pdf')
  expect(wrapper.get('progress').attributes('aria-label')).toBe('report.pdf')
  expect(wrapper.get('progress').element.value).toBe(0.4)
  expect(wrapper.get('button').text()).toBe('Remove')
  await wrapper.setProps({ error: 'Upload failed', previewSrc: '/thumb.png' })
  expect(wrapper.get('[role=alert]').text()).toBe('Upload failed')
  expect(wrapper.find('progress').exists()).toBe(false)
  expect(wrapper.get('img').attributes('alt')).toBe('')
})

it('Avatar renders a meaningful image label and explicit or derived fallback initials', async () => {
  const wrapper = mount(Avatar, { props: { label: '  Alice', size: 'lg' } })
  expect(wrapper.attributes()).toMatchObject({
    role: 'img',
    'aria-label': '  Alice',
    'data-size': 'lg',
  })
  expect(wrapper.text()).toBe('A')
  await wrapper.setProps({ initials: 'AL' })
  expect(wrapper.text()).toBe('AL')
})

it('Message preserves structured author and time and disables both text and actions', async () => {
  const wrapper = mount(Message, {
    props: { author: 'Alma', time: '12:00', datetime: '2026-12-19T12:00:00', align: 'end' },
    slots: {
      default: 'Hello',
      avatar: () => h(Avatar, { label: 'Alma' }),
      actions: '<button>Copy</button>',
    },
  })
  expect(wrapper.attributes()).toMatchObject({ 'aria-label': 'Alma', 'data-align': 'end' })
  expect(wrapper.get('time').attributes('datetime')).toBe('2026-12-19T12:00:00')
  expect(wrapper.get('p').text()).toBe('Hello')
  await wrapper.setProps({ disabled: true })
  expect(wrapper.get('p').attributes('data-disabled')).toBe('true')
  expect(wrapper.get('footer').attributes('inert')).toBeDefined()
})

it('Bubble and Marker render message content, reactions and treatment independently', async () => {
  const bubble = mount(Bubble, {
    props: { treatment: 'plain' },
    slots: { default: 'Message', reactions: '<button>Like</button>' },
  })
  expect(bubble.attributes('data-treatment')).toBe('plain')
  expect(bubble.get(`.${dsPrefix}-bubble__reactions`).text()).toBe('Like')
  const marker = mount(Marker, { props: { treatment: 'subtle' }, slots: { default: 'Today' } })
  expect(marker.attributes('data-treatment')).toBe('subtle')
  expect(marker.text()).toBe('Today')
})

it('MessageScroller exposes its log and jumps to the latest content after scrolling away', async () => {
  const wrapper = mount(MessageScroller, {
    props: { label: 'Conversation' },
    slots: { default: 'Messages' },
    attachTo: document.body,
  })
  const viewport = wrapper.get<HTMLElement>('[role=region]')
  expect(wrapper.get('[role=log]').attributes('aria-label')).toBe('Conversation')
  Object.defineProperties(viewport.element, {
    scrollHeight: { value: 400 },
    clientHeight: { value: 100 },
  })
  viewport.element.scrollTop = 80
  await viewport.trigger('scroll')
  expect(wrapper.get('button').text()).toBe('Jump to latest')
  await wrapper.get('button').trigger('click')
  expect(viewport.element.scrollTop).toBe(400)
  expect(wrapper.find('button').exists()).toBe(false)
  expect(document.activeElement).toBe(viewport.element)
})

it('Collapsible reports disclosure changes and Trace renders localized statuses and expandable source links', async () => {
  const disclosure = mount(Collapsible, {
    props: { label: 'Details' },
    slots: { default: 'Details content' },
    attachTo: document.body,
  })
  expect(disclosure.get('button').attributes('aria-expanded')).toBe('false')
  await disclosure.get('button').trigger('click')
  expect(disclosure.emitted('update:open')).toEqual([[true]])
  expect(disclosure.get('button').attributes('aria-expanded')).toBe('true')
  const trace = mount(Trace, {
    props: {
      steps: [
        {
          id: '1',
          title: 'Search',
          detail: 'Found results',
          status: 'complete',
          links: [{ label: 'Source', href: '/source' }],
        },
        { id: '2', title: 'Analyze', status: 'error' },
      ],
      statusLabels: { pending: 'Waiting', running: 'Working', complete: 'Done', error: 'Failed' },
    },
    attachTo: document.body,
  })
  expect(trace.text()).toContain('Done')
  expect(trace.text()).toContain('Failed')
  await trace.get('button').trigger('click')
  expect(trace.get('button').attributes('aria-expanded')).toBe('true')
  expect(trace.get('a').attributes('href')).toBe('/source')
})

it('Code preserves literal markup, counts mixed newlines and supports disabling line numbers', async () => {
  const wrapper = mount(Code, { props: { code: '<script>alert(1)</script>\r\n second\rthird\n' } })
  expect(wrapper.get('code').text()).toContain('<script>alert(1)</script>')
  expect(wrapper.find('script').exists()).toBe(false)
  expect(wrapper.findAll(`.${dsPrefix}-code__lines span`)).toHaveLength(4)
  await wrapper.setProps({ startLine: 301 })
  expect(wrapper.findAll(`.${dsPrefix}-code__lines span`).map(line=>line.text())).toEqual(['301','302','303','304'])
  await wrapper.setProps({ lineNumbers: false })
  expect(wrapper.find(`.${dsPrefix}-code__lines`).exists()).toBe(false)
})

it('Code highlights API types and exported JSON with Prism while keeping markup literal', async () => {
  const wrapper = mount(Code, { props: { code: 'type Intent = "action" | "neutral"', language: 'typescript', inline: true } })
  await vi.waitFor(() => expect(wrapper.get('.token.keyword').text()).toBe('type'))
  expect(wrapper.find(`code.${dsPrefix}-code-inline`).exists()).toBe(true)
  expect(wrapper.find('pre').exists()).toBe(false)
  expect(wrapper.findAll('.token.string').map(token => token.text())).toEqual(['"action"', '"neutral"'])
  await wrapper.setProps({ inline: false, language: 'json', code: '{"opacity": 100}' })
  expect(wrapper.get('.token.property').text()).toBe('"opacity"')
  expect(wrapper.get('.token.number').text()).toBe('100')
  await wrapper.setProps({ language: 'markup', code: '<img src=x onerror=alert(1)>' })
  expect(wrapper.get('code').text()).toBe('<img src=x onerror=alert(1)>')
  expect(wrapper.find('code img').exists()).toBe(false)
  await wrapper.setProps({ language: 'unsupported-language', code: '<script>example</script>' })
  expect(wrapper.get('code').text()).toBe('<script>example</script>')
  expect(wrapper.find('code script').exists()).toBe(false)
  wrapper.unmount()
})

it('Code uses a titled figure with an absolute active line and preserves the source in its viewport', async () => {
  const wrapper = mount(Code, { props: { title: 'components.json', code: '{\n  "value": true\n}', language: 'json', startLine: 7, activeLine: 8, lineNumbers: false } })
  expect(wrapper.get('figcaption').text()).toContain('components.json')
  expect(wrapper.get('[data-code-highlight="8"]').attributes('style')).toContain('--code-line-index: 1')
  expect(wrapper.get('pre code').element.textContent).toBe('{\n  "value": true\n}')
  expect(wrapper.find(`.${dsPrefix}-code__lines`).exists()).toBe(false)
  await wrapper.setProps({ activeLine: 10, copyable: false })
  expect(wrapper.find('[data-code-highlight]').exists()).toBe(false)
  expect(wrapper.find('button').exists()).toBe(false)
  await wrapper.setProps({ inline: true })
  expect(wrapper.find('figcaption').exists()).toBe(false)
  wrapper.unmount()
})

it('CodeBlock passes its code to the clipboard and announces successful copying', async () => {
  const descriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
  const writeText = vi.fn(async () => {})
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
  try {
    const wrapper = mount(CodeBlock, {
      props: {
        code: 'const a = 1',
        title: 'Example',
        copyLabel: 'Copy snippet',
        copiedLabel: 'Copied!',
      },
    })
    expect(wrapper.get('figcaption').text()).toContain('Example')
    await wrapper.get('button').trigger('click')
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith('const a = 1'))
    await vi.waitFor(() => expect(wrapper.get('button').text()).toBe('Copied!'))
    await wrapper.setProps({ code: 'const b = 2', copyCode: 'const a = 1\nconst b = 2', startLine: 2 })
    expect(wrapper.get('pre').text()).toBe('const b = 2')
    expect(wrapper.get(`.${dsPrefix}-code__lines`).text()).toBe('2')
    await wrapper.get('button').trigger('click')
    await vi.waitFor(() => expect(writeText).toHaveBeenLastCalledWith('const a = 1\nconst b = 2'))
    wrapper.unmount()
  } finally {
    if (descriptor) Object.defineProperty(navigator, 'clipboard', descriptor)
    else Reflect.deleteProperty(navigator, 'clipboard')
  }
})

it('Chart discards nonfinite points, renders negative bars and exposes formatted data to assistive technology', async () => {
  const wrapper = mount(Chart, {
    props: {
      label: 'Revenue',
      data: [
        { label: 'Loss', value: -10 },
        { label: 'Gain', value: 20 },
        { label: 'Invalid', value: Infinity },
      ],
      formatValue: (value) => `${value} USD`,
    },
  })
  expect(wrapper.get('figcaption').text()).toBe('Revenue')
  expect(wrapper.findAll('rect')).toHaveLength(2)
  expect(wrapper.findAll('dd').map((item) => item.text())).toEqual(['-10 USD', '20 USD'])
  expect(wrapper.get('svg').attributes('aria-hidden')).toBe('true')
  for (const rect of wrapper.findAll('rect'))
    expect(Number(rect.attributes('height'))).toBeGreaterThan(0)
  await wrapper.setProps({ type: 'area' })
  expect(wrapper.find('polygon').exists()).toBe(true)
  expect(wrapper.findAll('circle')).toHaveLength(2)
  await wrapper.setProps({ data: [] })
  expect(wrapper.find('svg').exists()).toBe(false)
  expect(wrapper.findAll('dd')).toHaveLength(0)
})

it('Table renders a semantic caption and DataTable sorts, filters, pages and reports empty results', async () => {
  const table = mount(Table, {
    props: { caption: 'Entries', striped: true },
    slots: { default: '<tbody><tr><td>A</td></tr></tbody>' },
  })
  expect(table.get('caption').text()).toBe('Entries')
  expect(table.get('table').attributes('data-striped')).toBe('true')
  const rows = [
    { id: 1, name: 'Zulu', score: 20 },
    { id: 2, name: 'Alpha', score: 3 },
    { id: 3, name: 'Beta', score: 11 },
  ]
  const wrapper = mount(DataTable<(typeof rows)[number]>, {
    props: {
      label: 'Scores',
      rows,
      columns: [
        { key: 'name', label: 'Name', value: (row) => row.name },
        { key: 'score', label: 'Score', value: (row) => row.score, sortable: true },
      ],
      rowKey: (row) => row.id,
      pageSize: 2,
      filterable: true,
    },
    attachTo: document.body,
  })
  const names = () => wrapper.findAll('tbody tr').map((row) => row.get('td').text())
  expect(names()).toEqual(['Zulu', 'Alpha'])
  await wrapper.get('th button').trigger('click')
  expect(wrapper.get('th[aria-sort]').attributes('aria-sort')).toBe('ascending')
  expect(names()).toEqual(['Alpha', 'Beta'])
  await wrapper.get('th button').trigger('click')
  expect(names()).toEqual(['Zulu', 'Beta'])
  const pageTwo = wrapper.findAll('button').find((button) => button.text() === '2')!
  await pageTwo.trigger('click')
  expect(names()).toEqual(['Alpha'])
  await wrapper.get('input').setValue('beta')
  expect(names()).toEqual(['Beta'])
  await wrapper.get('input').setValue('missing')
  expect(wrapper.get('[role=status]').text()).toBe('No results')
  expect(rows.map((row) => row.name)).toEqual(['Zulu', 'Alpha', 'Beta'])
})

it.each(['javascript:alert(1)', '  java\tscript:alert(1)', 'data:text/html,<script>alert(1)</script>', 'vbscript:msgbox(1)'])(
  'Link removes executable destination %s',
  href => {
    const wrapper = mount(Link, { props: { href }, slots: { default: 'Link' } })
    expect(wrapper.attributes('href')).toBeUndefined()
  },
)

it('Link isolates new windows while retaining legitimate destinations and rel tokens', () => {
  const wrapper = mount(Link, {
    props: { href: 'mailto:hello@example.com' },
    attrs: { target: '_blank', rel: 'opener external' },
  })
  expect(wrapper.attributes('href')).toBe('mailto:hello@example.com')
  expect(wrapper.attributes('rel')).toBe('external noopener')
})

it('highlighted code displays untrusted HTML as text', async () => {
  const source = '<img src=x onerror=alert(1)><script>alert(1)</script>'
  const wrapper = mount(Code, { props: { code: source, language: 'html' } })
  await vi.waitFor(() => expect(wrapper.find('.token').exists()).toBe(true))
  expect(wrapper.find('code').text()).toBe(source)
  expect(wrapper.find('code img').exists()).toBe(false)
  expect(wrapper.find('code script').exists()).toBe(false)
})
