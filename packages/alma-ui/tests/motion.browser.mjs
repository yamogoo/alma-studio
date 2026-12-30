import assert from 'node:assert/strict'
import { build } from 'vite'
import { chromium } from 'playwright'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

// Keep dynamic imports intact so the CSS-only check catches eager engine downloads.
const { output } = await build({
  logLevel: 'error',
  build: { write: false, cssCodeSplit: false, rollupOptions: { input: 'tests/motion.fixture.ts' } },
})
const entry = output.find(file => file.isEntry)
const styles = output.find(file => file.fileName.endsWith('.css'))
const engine = output.find(file => file.isDynamicEntry && Object.keys(file.modules).some(id => id.includes('/motion-dom/')))
assert.ok(engine, 'Motion should live in a lazy chunk')
const browser = await chromium.launch()
const indicator = '.' + dsPrefix + '-segmented-control__indicator'
const thumb = '.' + dsPrefix + '-switch__thumb'
const errors = []
try {
  for (const mode of ['default', 'css', 'offline', 'unsupported', 'reduced']) {
    const page = await browser.newPage({ reducedMotion: mode === 'reduced' ? 'reduce' : 'no-preference' })
    if (mode === 'unsupported') {
      await page.addInitScript(() => { delete Element.prototype.animate })
    }
    page.setDefaultTimeout(4500)
    page.on('pageerror', error => errors.push(error.message))
    let requested = 0
    await page.route('**/*', route => {
      const path = new URL(route.request().url()).pathname
      if (path === '/') return route.fulfill({
        contentType: 'text/html',
        body: '<link rel="stylesheet" href="/' + styles.fileName + '"><div id="app"></div>' +
          '<script type="module" src="/' + entry.fileName + '"></script>',
      })
      const file = output.find(f => '/' + f.fileName === path)
      if (!file) return route.abort()
      if (file === engine) {
        requested++
        if (mode === 'offline') return route.abort()
      }
      return route.fulfill({ contentType: file === styles ? 'text/css' : 'text/javascript', body: file.code ?? file.source })
    })
    await page.goto('http://alma.test/?' + mode)
    const animation = (selector, type) => page.waitForFunction(([s, t]) =>
      document.querySelector(s)?.getAnimations().some(a => a.constructor.name === t), [selector, type])
    await page.waitForSelector('#spin')
    const edges = page.locator('#beam .' + dsPrefix + '-beam__edge')
    const beamPosition = () => edges.evaluateAll(elements =>
      elements.map(edge => getComputedStyle(edge, '::before').offsetDistance))
    if (mode === 'reduced') {
      assert.deepEqual(await beamPosition(), ['61%', '61%'], 'Keep the light and glow together on the bottom edge')
      // Freeze the beam at the top-right corner of the example card.
      await page.locator('#beam').evaluate((el, prefix) => {
        el.style.cssText = 'position:fixed;inset:100px auto auto 100px;width:256px;height:96px;border-radius:8px'
        el.style.setProperty('--' + prefix + '-beam-progress', '-26%')
        el.style.setProperty('--' + prefix + '-beam-color', 'red')
        el.dataset.size = 'sm'
        document.body.style.background = 'white'
        document.body.style.paddingTop = '240px'
      }, dsPrefix)
      const corner = await page.screenshot({ clip: { x: 324, y: 68, width: 64, height: 64 } })
      const [top, right, inside, outside] = await page.evaluate(async png => {
        const image = await createImageBitmap(new Blob([png], { type: 'image/png' }))
        const ctx = new OffscreenCanvas(64, 64).getContext('2d')
        ctx.drawImage(image, 0, 0)
        const red = (x, y) => {
          const [r, g] = ctx.getImageData(x, y, 1, 1).data
          return r - g
        }
        return [red(16, 28), red(35, 48), red(16, 48), red(48, 16)]
      }, new Uint8Array(corner))
      assert.ok(top > 10 && right > 10, 'Glow must follow both sides of the corner')
      assert.ok(inside < 3 && outside < 3, 'Glow must stay outside the card and fade near the rim')
      await page.click('#toggle')
      assert.equal(requested, 0)
      assert.equal(await page.evaluate(() => document.getAnimations().filter(a => a.effect.getTiming().iterations === Infinity).length), 0)
      await page.close()
      console.log('Motion OK', mode)
      continue
    }
    const advanced = mode === 'default'
    await animation('#spin', advanced ? 'Animation' : 'CSSAnimation')
    await animation('#local', 'CSSAnimation')
    await animation('#beam', advanced ? 'Animation' : 'CSSAnimation')
    assert.equal(await page.locator('#beam').evaluate(el => el.getAnimations()[0].effect.getTiming().duration), 2000)
    const [line, glow] = await beamPosition()
    assert.equal(line, glow)
    await page.waitForFunction(start =>
      getComputedStyle(document.querySelector('#beam > span'), '::before').offsetDistance !== start, glow)
    await animation('#progress', advanced ? 'Animation' : 'CSSAnimation')
    assert.equal(requested, mode === 'css' || mode === 'unsupported' ? 0 : 1, mode)
    await page.evaluate(prefix => {
      for (const name of ['selection-move', 'layout-resize', 'navigation-change']) {
        document.body.style.setProperty('--' + prefix + '-motion-pattern-' + name + '-duration', '0.6s')
      }
    }, dsPrefix)
    await page.click('#toggle')
    await Promise.all([indicator, thumb, '#resize', '.page'].map(s => animation(s, advanced ? 'Animation' : 'CSSTransition')))
    await animation('#local-resize', 'CSSTransition')
    assert.equal(await page.locator(indicator).evaluate(el => el.getAnimations()[0].effect.getTiming().duration), 600)
    await page.click('#toggle')
    await page.click('#toggle')
    await page.waitForFunction(() => document.querySelector('#resize').style.height === '' &&
      document.querySelector('#resize').offsetHeight === 120 && document.querySelectorAll('.page').length === 1)
    assert.equal(await page.locator('.page').textContent(), 'Second')
    assert.equal(await page.locator('#progress').evaluate(el => el.getAnimations().length), 0)
    assert.equal(await page.locator('#beam').evaluate(el => el.getAnimations()[0].playState), 'paused')
    const gap = await page.locator(indicator).evaluate(el => {
      const rect = el.getBoundingClientRect()
      const selected = el.parentElement.querySelector('[data-value="b"]').getBoundingClientRect()
      return Math.abs(rect.left - selected.left) + Math.abs(rect.width - selected.width)
    })
    assert.ok(gap < 1, 'indicator should finish on current selection')
    if (mode === 'css') {
      assert.equal(requested, 0)
      await page.click('#engine')
      await animation('#spin', 'Animation')
      await page.click('#toggle')
      await animation(indicator, 'Animation')
      await page.click('#engine')
      await animation('#spin', 'CSSAnimation')
    }
    await page.click('#open')
    await page.getByRole('dialog').waitFor()
    await page.keyboard.press('Escape')
    await page.getByRole('dialog').waitFor({ state: 'detached' })
    await page.click('#toggle')
    if (advanced) await animation('#resize', 'Animation')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.waitForFunction(() => document.getAnimations().length === 0)
    await page.waitForFunction(() => document.querySelector('#resize').style.height === '' &&
      document.querySelectorAll('.page').length === 1)
    await page.close()
    console.log('Motion OK', mode)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
