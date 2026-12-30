import assert from 'node:assert/strict'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import { build } from 'vite'
import { chromium } from 'playwright'
import { gzipSync } from 'node:zlib'

const { output } = await build({ logLevel: 'error', build: { write: false, cssCodeSplit: false,
  rollupOptions: { input: 'tests/materials.fixture.ts' } } })
const engine = output.find(f => f.type === 'chunk' && f.isDynamicEntry && f.facadeModuleId.includes('webgl'))
assert(engine && !Object.keys(engine.modules).some(id => id.includes('/react/')))
console.log('lazy JS bytes / gzip', Buffer.byteLength(engine.code), gzipSync(engine.code).length)
const browser = await chromium.launch(process.env.HARDWARE
  ? { channel: 'chromium', args: ['--enable-gpu', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])] }
  : { args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 780, height: 520 }, reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', e => errors.push(String(e)))
  page.on('console', m => { if (m.type() === 'error') console.error(m.text()) })
  const requests = []
  await page.route('http://fixture.test/**', route => {
    const path = new URL(route.request().url()).pathname.slice(1)
    requests.push(path)
    const file = output.find(f => f.fileName === path)
    if (file) return route.fulfill({ contentType: path.endsWith('.css') ? 'text/css' : 'text/javascript', body: file.code ?? file.source })
    return route.fulfill({ contentType: 'text/html', body: '<!doctype html><link rel="stylesheet" href="/' +
      output.find(f => f.fileName.endsWith('.css')).fileName + '"><div id="app"></div><script type="module" src="/' +
      output.find(f => f.isEntry).fileName + '"></script>' })
  })
  await page.addInitScript(() => {
    window.__benchExpose = true
    window.contexts = new Set()
    for (const proto of [HTMLCanvasElement.prototype, OffscreenCanvas.prototype]) {
      const create = proto.getContext
      proto.getContext = function (kind, ...args) {
        const context = create.call(this, kind, ...args)
        if (kind === 'webgl' && context) window.contexts.add(context)
        return context
      }
    }
    window.captures = 0
    const draw = CanvasRenderingContext2D.prototype.drawImage
    CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
      if (image instanceof Image && image.src.startsWith('data:image/svg')) window.captures++
      return draw.call(this, image, ...args)
    }
  })
  await page.goto('http://fixture.test/')
  page.setDefaultTimeout(6000)
  const patch = values => page.evaluate(values => Object.assign(window.state, values), values)
  const check = async (renderer, count = 1) => {
    await page.waitForFunction(([name, n]) => document.querySelectorAll('[data-renderer="' + name + '"]').length === n,
      [renderer, count]).catch(async e => { console.error(errors, await page.locator('output').textContent()); throw e })
  }
  const surface = page.locator('.toolbar').first()
  await surface.waitFor()
  assert.equal(await page.locator('[data-material-layer]').count(), 0)
  await patch({ preset: 'frostedGlass' })
  await check('frostedGlass')
  await patch({ preset: 'floatingChrome', reduced: true })
  await check('standard')
  await patch({ reduced: false, disabledSource: true })
  await check('frostedGlass')
  assert(!requests.includes(engine.fileName))
  assert.equal(await page.evaluate(() => window.contexts.size), 0)
  await patch({ disabledSource: false })
  await check('webgl')
  const frames = n => page.evaluate(n => new Promise(resolve => {
    const tick = () => --n ? requestAnimationFrame(tick) : resolve()
    requestAnimationFrame(tick)
  }), n)
  const stats = () => page.evaluate(() => {
    const { contexts, webgl, refracting, total } = window.__slgEngine.stats()
    return { contexts, webgl, refracting, uploads: total.uploads, captures: window.captures }
  })
  const device = await page.evaluate(() => {
    const gl = [...window.contexts].find(ctx => !ctx.isContextLost())
    return { dpr: devicePixelRatio, renderer: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL) }
  })
  console.log(process.platform, process.arch, browser.version(), device)
  if (process.env.HARDWARE) assert.doesNotMatch(device.renderer, /swiftshader|llvmpipe|software/i)
  const checkTint = async () => {
    const [alpha, shield] = await surface.locator('[data-material-layer]').evaluate((layer, prefix) => {
      const probe = document.createElement('i')
      probe.style.transition = 'none'; layer.appendChild(probe)
      layer.style.setProperty('--' + prefix + '-material-color', 'rgb(20 30 40 / .5)')
      const after = getComputedStyle(layer, '::after')
      const ctx = document.createElement('canvas').getContext('2d')
      function channel(color) {
        ctx.clearRect(0, 0, 1, 1)
        ctx.fillStyle = color
        ctx.fillRect(0, 0, 1, 1)
        return ctx.getImageData(0, 0, 1, 1).data[3]
      }
      probe.style.color = after.getPropertyValue('--' + prefix + '-material-tint')
      const result = [channel(getComputedStyle(probe).color), channel(after.backgroundColor)]
      layer.style.removeProperty('--' + prefix + '-material-color')
      probe.remove()
      return result
    }, dsPrefix)
    assert(Math.abs(alpha - 255 * .5 * .28) < 1, 'semantic alpha × tintOpacity = ' + alpha)
    assert(Math.abs(shield - 255 * .56) < 1, 'foreground protection = ' + shield)
  }
  async function contrast() {
    const ratios = await surface.evaluate((toolbar, prefix) => {
      const after = getComputedStyle(toolbar.querySelector('[data-material-layer]'), '::after')
      const ctx = document.createElement('canvas').getContext('2d')
      const undo = getComputedStyle(toolbar.querySelector('button'))
      const luminance = (...colors) => {
        for (const color of colors) {
          ctx.fillStyle = color
          ctx.fillRect(0, 0, 1, 1)
        }
        const [r, g, b] = Array.from(ctx.getImageData(0, 0, 1, 1).data, c => {
          const x = c / 255
          return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4
        })
        return .2126 * r + .7152 * g + .0722 * b
      }
      const result = { text: 21, focus: 21 }
      const focus = getComputedStyle(toolbar.querySelectorAll('button')[1]).outlineColor
      for (const color of ['#000', '#fff', '#ff0080', '#00ff80']) {
        const panel = [color, after.backgroundColor, ...['veil', 'tint'].map(key =>
          after.getPropertyValue('--' + prefix + '-material-' + key))]
        function ratio(bg, fg) {
          const a = luminance(...bg), b = luminance(...bg, fg)
          return (Math.max(a, b) + .05) / (Math.min(a, b) + .05)
        }
        result.text = Math.min(result.text, ratio([...panel, undo.backgroundColor], undo.color))
        result.focus = Math.min(result.focus, ratio(panel, focus))
      }
      return result
    }, dsPrefix)
    console.log('minimum contrast', ratios)
    assert(ratios.text >= 4.5 && ratios.focus >= 3)
  }
  await checkTint()
  const scroll = value => page.locator('.scroll').evaluate((el, value) => { el.scrollTop = value }, value)
  await scroll(48)
  await frames(6)
  const rect = await surface.boundingBox()
  const pixels = async () => {
    const png = await surface.screenshot()
    return page.evaluate(async base64 => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + base64
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      const ctx = c.getContext('2d')
      ctx.drawImage(img, 0, 0)
      const sample = (y, h) => Array.from(ctx.getImageData(12, y, c.width - 24, h).data)
      return { edge: sample(1, 6), center: sample(17, 17) }
    }, png.toString('base64'))
  }
  const delta = (a, b) => a.filter((v, i) => Math.abs(v - b[i]) > 12).length
  const zero = await pixels()
  const strength = value => page.evaluate(v => { window.state.config.materials.floatingChrome.refraction = v }, value)
  await strength(.32)
  await frames(6)
  const bent = await pixels()
  console.log('changed channels edge / center', delta(zero.edge, bent.edge), delta(zero.center, bent.center))
  assert(delta(zero.edge, bent.edge) > 100)
  assert(delta(zero.center, bent.center) < 30)
  assert.deepEqual(await surface.boundingBox(), rect)
  await strength(0)
  await frames(4)
  // Move the striped row out of the measured strip, then bring it back.
  const before = await stats()
  await scroll(0)
  await frames(5)
  const plain = await pixels()
  assert(delta(plain.edge, zero.edge) > 100)
  await scroll(48)
  await frames(5)
  assert(delta((await pixels()).edge, zero.edge) < 30)
  assert.equal((await stats()).captures, before.captures)
  await page.getByText('Update rows').click()
  await page.waitForFunction(n => window.captures > n, before.captures)
  await frames(6)
  assert(delta((await pixels()).edge, zero.edge) > 200)
  await patch({ mode: 'dark' })
  await frames(12)
  await checkTint()
  assert(delta((await pixels()).center, zero.center) > 200)
  await patch({ mode: 'light' })
  await page.getByText('Update rows').click()
  await strength(.16)
  await frames(10)
  const undo = surface.locator('button').first()
  await undo.focus()
  await page.keyboard.press('Space')
  assert.equal(await undo.getAttribute('aria-pressed'), 'true')
  await page.keyboard.press('Tab')
  const trigger = page.getByRole('button', { name: 'Settings' })
  assert(await trigger.evaluate(el => el.matches(':focus-visible') && parseFloat(getComputedStyle(el).outlineWidth) > 0))
  await contrast()
  await patch({ mode: 'dark' })
  await frames(18)
  await contrast()
  await patch({ mode: 'light' })
  await frames(18)
  const start = await stats()
  for (let i = 0; i < 12; i++) {
    assert(await trigger.evaluate(el => document.activeElement === el))
    await page.keyboard.press('Enter')
    await check('webgl', 2)
    assert(await page.getByText('Archived').isDisabled())
    assert.equal((await stats()).contexts, 1)
    await page.keyboard.press('Escape')
    await page.locator('[role=dialog]').waitFor({ state: 'detached' })
    await frames(3)
  }
  const end = await stats()
  console.log('12 openings', start, end)
  assert.equal(end.webgl, start.webgl)
  assert.equal(end.contexts, start.contexts)
  for (const count of [1, 3]) {
    for (const preset of ['none', 'frostedGlass', 'floatingChrome']) {
      await patch({ preset, count })
      await scroll(0)
      if (preset !== 'none') await check(preset === 'floatingChrome' ? 'webgl' : preset, count)
      await frames(10)
      const begin = await stats()
      const p95 = await page.evaluate(async () => {
        const el = document.querySelector('.scroll')
        const times = []
        for (let i = 0; i <= 90; i++) {
          const t = await new Promise(requestAnimationFrame)
          times.push(t)
          el.scrollTop = i * 5
        }
        return times.slice(1).map((v, i) => v - times[i]).sort((a, b) => a - b)[85].toFixed(2)
      })
      const after = await stats()
      console.log({ count, preset, contexts: after.contexts, refracting: after.refracting,
        recaptures: after.captures - begin.captures, uploads: after.uploads - begin.uploads, p95 })
      assert.equal(after.contexts, preset === 'floatingChrome' ? 1 : 0)
      assert.equal(after.captures, begin.captures)
    }
  }
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })))
  await check('standard', 3)
  assert.equal((await stats()).contexts, 0)
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })))
  await check('webgl', 3)
  await page.emulateMedia({ forcedColors: 'active' })
  await check('standard', 3)
  assert.equal((await stats()).contexts, 0)
  await page.emulateMedia({ forcedColors: 'none' })
  await check('webgl', 3)
  await page.evaluate(() => {
    for (const gl of window.contexts) if (!gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext()
  })
  await check('frostedGlass', 3)
  await patch({ disabledSource: true })
  await frames(2)
  await patch({ disabledSource: false })
  await check('webgl', 3)
  await patch({ preset: 'none' })
  await frames(3)
  assert.equal((await stats()).contexts, 0)
  await patch({ actions: true, count: 2, preset: 'liquidGlass' })
  await check('webgl', 3)
  const action = page.locator('button').first()
  assert.equal(await action.getAttribute('type'), 'button')
  assert.equal(await action.locator('[data-slot]').count(), 2)
  assert.equal(await action.locator('[data-material-layer]').getAttribute('aria-hidden'), 'true')
  assert.equal(await action.locator('[data-material-layer]').evaluate(el => getComputedStyle(el).pointerEvents), 'none')
  assert(await page.locator('button').nth(1).isDisabled())
  await action.focus()
  await page.keyboard.press('Space')
  assert.equal(await action.getAttribute('aria-pressed'), 'true')
  await action.click()
  assert.equal(await action.getAttribute('aria-pressed'), 'false')
  await page.evaluate(() => window.scrollTo(0, 30))
  await page.setViewportSize({ width: 755, height: 480 })
  await frames(6)
  await check('webgl', 3)
  await patch({ count: 16 })
  await page.locator('[data-material-reason="surface-budget"]').waitFor()
  assert.equal((await stats()).contexts, 1)
  await patch({ preset: 'none' })
  await frames(4)
  assert.equal((await stats()).contexts, 0)
  assert.deepEqual(errors, [])
} finally { await browser.close() }
