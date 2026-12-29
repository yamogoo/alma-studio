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
  input: 'tests/menuNavigation.fixture.ts', preserveEntrySignatures: 'strict',
  output: { format: 'iife', name: 'Paint', inlineDynamicImports: true },
} } })
const browser = await chromium.launch()
const page = await browser.newPage({ reducedMotion: 'reduce' })
page.setDefaultTimeout(2500)
const errors = []
page.on("pageerror", e => console.error(e))
page.on('pageerror', error => errors.push(error.message))
try {
  await page.setContent('<div id="app" style="width:248px"></div>')
  await page.addStyleTag({ content: output.find(f => f.fileName.endsWith('.css')).source })
  await page.addStyleTag({ content: [files['tokens.css'], files['themes.css'], files['components/button.css'],
    '*{animation:none!important;transition:none!important}'].join('\n') })
  await page.addScriptTag({ content: output.find(f => f.type === 'chunk').code })
  await page.evaluate(args => window.Paint.mount(...args), [controlSurface.intents, cardSurface.intents])
  const own = (id, attr) => page.locator('[data-key=' + id + '] > [data-menu-visual] [data-menu-' + attr + ']')
  const row = id => own(id, 'activate')
  const disclosure = id => own(id, 'disclosure')
  const state = id => page.locator('[data-key=' + id + '] > [data-menu-visual]').getAttribute('data-row-state')
  const checked = page.getByRole('checkbox', { name: 'Enable' })
  const focus = async locator => assert.ok(await locator.evaluate(el => el === document.activeElement))
  const dimensions = () => page.locator('[data-menu-visual]').evaluateAll(nodes =>
    nodes.map(el => [el.getBoundingClientRect().width, el.getBoundingClientRect().height]))
  assert.deepEqual(errors, [])
  assert.deepEqual(await dimensions(), [[248, 32], [228, 32], [208, 32], [188, 32], [248, 32], [248, 32]])
  async function checkLayout(dir) {
    const positions = await page.locator('[data-menu-visual]').evaluateAll(nodes => nodes.map(el => {
      const style = getComputedStyle(el)
      const box = el.getBoundingClientRect()
      const label = el.querySelector('[data-menu-activate]').getBoundingClientRect()
      return [style.direction, style.paddingInlineStart, style.direction === 'rtl' ? box.left : box.right,
        Math.round(style.direction === 'rtl' ? box.right - label.right : label.left - box.left)]
    }))
    for (const pos of positions) assert.deepEqual(pos, [dir, '12px', positions[0][2], 12])
  }
  await checkLayout('ltr')
  assert.equal(await page.locator('button button, button input').count(), 0)
  assert.equal(await state('first'), 'selected')
  assert.equal(await state('mid'), 'default')
  assert.equal(await state('lower'), 'default')
  assert.equal(await state('leaf'), 'selected')
  assert.equal(await state('disabled'), 'disabled')
  assert.equal(await disclosure('mid').getAttribute('aria-expanded'), 'true')
  await checked.uncheck()
  assert.equal(await state('first'), 'selected')
  assert.equal(await row('leaf').getAttribute('aria-current'), 'page')
  await checked.press('Escape')
  await focus(disclosure('lower'))
  await row('leaf').waitFor({ state: 'hidden' })
  await disclosure('lower').press('Enter')
  await row('leaf').waitFor({ state: 'visible' })
  assert.ok(!await checked.isChecked())
  await row('leaf').focus()
  await page.evaluate(() => { window.Paint.expanded.value = false })
  await focus(disclosure('mid'))
  await disclosure('mid').press('Space')
  await row('leaf').press('End')
  await focus(row('last'))
  await row('last').press('Enter')
  assert.equal(await state('last'), 'selected')
  assert.notEqual(await state('first'), 'selected')
  await row('last').press('ArrowUp')
  await focus(row('leaf'))
  await row('leaf').press('Space')
  await row('leaf').hover()
  assert.equal(await state('leaf'), 'selected')
  await row('leaf').press('Home')
  await focus(row('first'))
  await row('first').press('ArrowRight')
  await focus(row('mid'))
  await page.evaluate(() => { window.Paint.moved.value = true; document.documentElement.dir = 'rtl' })
  assert.equal(await row('mid').textContent(), 'Renamed')
  assert.equal(await state('last'), 'selected')
  assert.notEqual(await state('first'), 'selected')
  await row('last').press('ArrowLeft')
  await focus(row('mid'))
  await row('mid').press('ArrowRight')
  await row('leaf').waitFor({ state: 'hidden' })
  await row('mid').press('ArrowLeft')
  await row('leaf').waitFor({ state: 'visible' })
  await row('mid').press('ArrowLeft')
  await focus(row('lower'))
  assert.equal(await row('leaf').getAttribute('aria-current'), 'page')
  await checkLayout('rtl')
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/rtl.png' })
  assert.deepEqual(errors, [])
  console.log('Navigation, isolated controls, selection ancestry, focus recovery, RTL and branch move passed')
} finally {
  await browser.close()
}
