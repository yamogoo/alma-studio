// @vitest-environment node
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { expect, it, vi } from 'vitest'
import { createAlmaTauri, useAlmaRuntime } from '../tauri'
import { createRuntimeAdapter } from './adapter'
import { useTheme } from '../composables/useTheme'

it('does not access browser or native modules during SSR', async () => {
  expect(typeof window).toBe('undefined')
  const source = vi.fn()
  const adapter = createRuntimeAdapter({}, source)
  await adapter.start()
  expect(source).not.toHaveBeenCalled()
  const render = (theme: 'light' | 'dark') => renderToString(createSSRApp({ setup() {
    const runtime = useAlmaRuntime()
    const selected = useTheme()
    return () => h('main', { 'data-runtime': runtime.runtime.value, 'data-theme': selected.resolvedTheme.value }, 'SSR')
  } }).use(createAlmaTauri({ theme })))
  const [light, dark] = await Promise.all([render('light'), render('dark')])
  expect(light).toContain('data-runtime="web" data-theme="light"')
  expect(dark).toContain('data-runtime="web" data-theme="dark"')
})
