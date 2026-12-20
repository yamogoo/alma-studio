// @vitest-environment node
import { h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { expect, it } from 'vitest'
import Carousel from './Carousel.vue'

it('prerenders an accessible list with links before the browser initializes Ark UI', async () => {
  const html = await renderToString(
    h(
      Carousel,
      { label: 'Learning modules', viewportId: 'modules' },
      {
        default: () => [
          h('li', [h('a', { href: '/materials/QC-001' }, 'Foundations')]),
          h('li', [h('a', { href: '/materials/QC-033' }, 'Entanglement')]),
        ],
      },
    ),
  )
  expect(html).toContain('role="region"')
  expect(html).toContain('aria-label="Learning modules"')
  expect(html).toContain('id="modules"')
  expect(html).toContain('<ol')
  expect(html).toContain('href="/materials/QC-001"')
  expect(html).toContain('href="/materials/QC-033"')
  expect(html).not.toContain('transform:')
  expect(html).not.toContain('data-ready')
})
