// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import AnimatedContainer from './AnimatedContainer.vue'
it('renders complete content on the server without window, document or measured dimensions', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')
  const html = await renderToString(
    createSSRApp({
      render: () =>
        h(AnimatedContainer, { transitionKey: 'server' }, () =>
          h('form', [h('input', { name: 'email' })]),
        ),
    }),
  )
  expect(html).toContain('<form>')
  expect(html).toContain('name="email"')
  expect(html).not.toContain('height:')
  expect(html).not.toContain('opacity:')
})
