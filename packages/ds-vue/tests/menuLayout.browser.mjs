import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { build } from 'vite'

const { output } = await build({ logLevel: 'error', build: { write: false, cssCodeSplit: false, rollupOptions: {
  input: 'tests/menuLayout.fixture.ts', preserveEntrySignatures: 'strict',
  output: { format: 'iife', name: 'Layout', inlineDynamicImports: true },
} } })
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.setContent('<div id="app"></div>')
  await page.addStyleTag({ content: await readFile('../tokens/css/alma.css', 'utf8') })
  await page.addStyleTag({ content: output.find(f => f.fileName.endsWith('.css')).source })
  await page.addScriptTag({ content: output.find(f => f.type === 'chunk').code })
  await page.evaluate(() => window.Layout.mount())
  for (const dir of ['ltr', 'rtl']) for (const width of [248, 179, 168, 140]) {
    const { bounds, header, separator } = await page.locator('#app').evaluate((host, { width, dir }) => {
      host.dir = dir
      host.style.inlineSize = width + 'px'
      const rect = element => element.getBoundingClientRect().toJSON()
      return {
        bounds: [...host.querySelectorAll('[data-menu-container]')].map(rect),
        header: rect(host.querySelector('header')),
        separator: rect(host.querySelector('[role=separator]')),
      }
    }, { width, dir })
    assert.equal(header.height, 40)
    assert.equal(separator.width, width - 24)
    assert.equal(bounds.length, 9)
    const edge = dir === 'ltr' ? 'right' : 'left'
    for (const [depth, rect] of bounds.entries()) {
      assert.equal(rect.width, Math.min(width, Math.max(168, width - depth * 20)), dir + ' depth ' + depth)
      assert.equal(rect[edge], bounds[0][edge])
    }
  }
  assert.deepEqual(errors, [])
  console.log('Menu layout passed in both directions at four widths and nine levels')
} finally {
  await browser.close()
}
