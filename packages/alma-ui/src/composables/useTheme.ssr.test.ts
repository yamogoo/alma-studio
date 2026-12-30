// @vitest-environment node
import { expect, it } from 'vitest'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { useTheme } from './useTheme'

it('initializes safely during SSR without accessing browser storage or media queries', async () => {
  expect(typeof window).toBe('undefined')
  expect(typeof document).toBe('undefined')
  const html = await renderToString(
    createSSRApp({
      setup() {
        const theme = useTheme()
        theme.initTheme()
        return () => h('main', { 'data-theme': theme.resolvedTheme.value }, 'Content')
      },
    }),
  )
  expect(html).toContain('data-theme="light"')
  expect(html).toContain('Content')
})
