import { build } from 'vite'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { initialize, readRegistry, webFiles } from '@alma-tokens/compiler'

const { config } = initialize({ revision: 51 })
const registry = readRegistry(config)
const { controlSurface, cardSurface } = registry.surfaceContracts
const files = webFiles(registry, { prefix: 'alma' }, {
  semantic: true, foundations: true, themes: true, recipes: true, components: true, compositionIntents: true,
})
const { output } = await build({ logLevel: 'error', build: { write: false, cssCodeSplit: false, rollupOptions: {
  input: 'tests/compositionPaint.fixture.ts', preserveEntrySignatures: 'strict',
  output: { format: 'iife', name: 'Paint', inlineDynamicImports: true },
} } })
const browser = await chromium.launch()
const page = await browser.newPage({ reducedMotion: 'reduce' })
const errors = []
page.on('pageerror', error => errors.push(error.message))
try {
  await page.setContent('<div id="app"></div>')
  await page.addStyleTag({ content: output.find(f => f.fileName.endsWith('.css')).source })
  await page.addStyleTag({ content: [files['tokens.css'], files['themes.css'], files['components/button.css'],
    '*{animation:none!important;transition:none!important}'].join('\n') })
  await page.addScriptTag({ content: output.find(f => f.type === 'chunk').code })
  await page.evaluate(args => window.Paint.mount(...args), [controlSurface.intents, cardSurface.intents])
  const read = (mode, local) => page.evaluate(async ({ mode, local }) => {
    const host = document.querySelector('#app [data-theme]')
    host.dataset.theme = mode
    window.Paint.local.value = local
    await Promise.resolve()
    function inspect(id) {
      const root = document.getElementById(id)
      const [row, sibling, unbound] = root.querySelectorAll('[data-region=Item]')
      const paint = el => {
        const style = getComputedStyle(el)
        return [style.backgroundColor, style.color, style.getPropertyValue('--_card-border').trim()]
      }
      const rail = document.getElementById('rail-' + id)
      const connected = (el,owner) => {
        for (const role of ['bg','fg']) {
          if (!getComputedStyle(el).getPropertyValue('--_'+owner+'-'+role).trim())
            throw Error('Missing Classic binding for '+owner+' '+role+' in '+mode)
        }
        return paint(el).slice(0,2)
      }
      return {
        rail: connected(rail,'sidebar'),
        error: connected(rail.querySelector('[data-count]'),'tag'),
        avatar: connected(rail.querySelector('.alma-avatar__fallback'),'avatar'),
        panel: paint(root), row: paint(row), sibling: paint(sibling), unbound: paint(unbound),
        action: paint(row.querySelector('button')).slice(0, 2),
        separator: getComputedStyle(row.querySelector('[role=separator]')).backgroundColor,
      }
    }
    return { primary: inspect('primary'), inverse: inspect('inverse'), mode: host.dataset.theme }
  }, { mode, local })
  for (const [mode, partner] of [['light', 'dark'], ['dark', 'light'],
    ['alma-frost-light', 'alma-frost-dark'], ['alma-frost-dark', 'alma-frost-light']]) {
    const opposite = (await read(partner)).primary
    const base = await read(mode)
    assert.equal(base.mode, mode)
    for (const key of ['panel', 'row', 'sibling', 'separator', 'rail']) assert.deepEqual(base.inverse[key], opposite[key], key)
    assert.notEqual(base.primary.panel[0], base.inverse.panel[0])
    assert.notEqual(base.inverse.row[0], 'rgba(0, 0, 0, 0)')
    for (const key of ['action','avatar','error']) assert.deepEqual(base.inverse[key], base.primary[key],key)
    assert.deepEqual(base.inverse.unbound, base.primary.row)
    const mixed = await read(mode, 'inverse')
    assert.deepEqual(mixed.primary, { ...base.primary, row: opposite.row, separator: opposite.separator })
    assert.deepEqual(mixed.inverse, base.inverse)
    assert.deepEqual(await read(mode), base)
    console.log(mode, JSON.stringify(base.primary), JSON.stringify(base.inverse))
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
