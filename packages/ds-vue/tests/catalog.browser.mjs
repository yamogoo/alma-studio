import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { build } from 'vite'
import { chromium } from 'playwright'

const { output } = await build({
  logLevel: 'error',
  build: { write: false, cssCodeSplit: false, rollupOptions: {
    input: 'tests/catalog.fixture.ts', output: { format: 'iife', inlineDynamicImports: true },
  } },
})
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 900 }, reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.setContent('<div id="app"></div>')
  await page.addStyleTag({ content: output.find(file => file.fileName.endsWith('.css')).source })
  await page.addStyleTag({ content: '[data-case]{width:24rem;margin:1rem}[data-case=resizable]{height:15rem}*,*::before,*::after{animation:none!important;transition:none!important}' })
  await page.addScriptTag({ content: output.find(file => file.type === 'chunk').code })
  const samples = {}
  for (const mode of ['light', 'dark']) {
    await page.evaluate(mode => document.documentElement.dataset.theme = mode, mode)
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    samples[mode] = await page.evaluate(() => {
      const properties = ['height', 'width', 'padding', 'gap', 'borderRadius', 'borderTopWidth', 'fontSize', 'lineHeight', 'fontWeight', 'backgroundColor', 'color']
      return Object.fromEntries([...document.querySelectorAll('[data-case]')].map(root => {
        const metrics = {}
        for (const el of root.querySelectorAll('*')) {
          const s = getComputedStyle(el)
          const rect = el.getBoundingClientRect()
          if (!rect.width || !rect.height || s.visibility === 'hidden') continue
          for (const name of [el.localName, ...el.classList]) {
            metrics[name] ??= Object.fromEntries(properties.map(key => [key, s[key]]))
          }
        }
        return [root.dataset.case, metrics]
      }))
    })
  }
  if (process.env.ALMA_CATALOG) writeFileSync(process.env.ALMA_CATALOG, JSON.stringify(samples))
  assert.deepEqual(errors, [])
  for (const [mode, cases] of Object.entries(samples)) {
    assert.equal(Object.keys(cases).length, 66)
    for (const [name, metrics] of Object.entries(cases)) assert.ok(Object.keys(metrics).length, mode + ' ' + name)
  }
  assert.notEqual(samples.light.button.button.backgroundColor, samples.dark.button.button.backgroundColor)
} finally {
  await browser.close()
}
