import assert from 'node:assert/strict'
import { build } from 'vite'
import { chromium } from 'playwright'
import { dsPrefix } from '@alma-tokens/tokens/prefix'

const { output } = await build({
  logLevel: 'error',
  build: {
    write: false, minify: false, cssCodeSplit: false,
    rollupOptions: { input: 'tests/theme.fixture.ts', output: { format: 'iife', inlineDynamicImports: true } },
  },
})
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  page.on('pageerror', error => { throw error })
  await page.setContent('<div id="base"></div><div id="app"></div>')
  await page.addStyleTag({ content: output.find(file => file.fileName.endsWith('.css')).source })
  await page.addScriptTag({ content: output.find(file => file.type === 'chunk').code })
  const inspect = selector => page.locator(selector).evaluate(async el => {
    await Promise.allSettled(el.getAnimations().map(animation => animation.finished))
    const { backgroundColor, color, height } = getComputedStyle(el)
    return { tag: el.tagName, classes: el.className, ...el.dataset, backgroundColor, color, height }
  })
  const check = async (selector, expected) => {
    const actual = await inspect(selector)
    for (const [key, value] of Object.entries(expected)) assert.equal(actual[key], value, selector + ' ' + key)
  }
  const solid = 'oklch(0 0 0)'
  const clear = 'rgba(0, 0, 0, 0)'
  await check('#plain', { tag: 'BUTTON', buttonContract: undefined, buttonIntent: 'accent', height: '32px',
    classes: `${dsPrefix}-button ${dsPrefix}-button--solid ${dsPrefix}-button--md`, backgroundColor: solid, color: 'oklch(0.985 0 0)' })
  await check('#legacy', { buttonContract: undefined, buttonIntent: 'action', buttonTreatment: 'transparent', height: '32px', backgroundColor: clear })
  await check('#modern', { buttonContract: 'surface', buttonRadius: 'system', height: '32px', backgroundColor: solid, color: 'oklch(0.985 0 0)' })
  await check('#icon', { iconButtonSize: 'md', buttonIntent: 'action', buttonTreatment: 'transparent', height: '32px', backgroundColor: clear })
  await check('#base .' + dsPrefix + '-input', { tag: 'DIV', size: 'md', intent: 'primary', treatment: 'solid', height: '32px', backgroundColor: await page.evaluate(() => {
    const probe = document.createElement('div')
    probe.style.backgroundColor = 'var(--alma-color-surface-neutral-solid-low-default-bg)'
    document.body.append(probe)
    const color = getComputedStyle(probe).backgroundColor
    probe.remove()
    return color
  }) })
  await check('#badge', { tag: 'SPAN', classes: `${dsPrefix}-badge ${dsPrefix}-badge--accent`, color: 'oklch(0.985 0 0)', backgroundColor: solid })
  const rgba = selector => page.locator(selector).evaluate(el => {
    const ctx = document.createElement('canvas').getContext('2d')
    ctx.fillStyle = getComputedStyle(el).backgroundColor
    ctx.fillRect(0, 0, 1, 1)
    return Array.from(ctx.getImageData(0, 0, 1, 1).data)
  })
  const contrast = selector => page.locator(selector).evaluate(el => {
    const ctx = document.createElement('canvas').getContext('2d')
    const luminance = color => {
      ctx.fillStyle = color
      ctx.fillRect(0, 0, 1, 1)
      const rgb = Array.from(ctx.getImageData(0, 0, 1, 1).data).slice(0, 3)
      return rgb.map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
        .reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0)
    }
    const style = getComputedStyle(el)
    const bg = luminance(style.backgroundColor)
    const fg = luminance(style.color)
    return (Math.max(bg, fg) + .05) / (Math.min(bg, fg) + .05)
  })
  assert.ok(await contrast('#frostSelection') >= 4.5)
  assert.ok(await contrast('#nestedSelection') >= 4.5)
  assert.equal(await page.locator('#frostSelection').evaluate(el =>
    getComputedStyle(el.querySelector('svg')).color === getComputedStyle(el).color), true)
  const brand = await inspect('#brand')
  await check('#brand', { buttonIntent: 'accent', buttonRadius: 'full', buttonProminence: 'high', buttonTreatment: 'solid', height: '32px' })
  const blue = 'rgb(145, 167, 255)'
  await check('#editor', { backgroundColor: blue, height: '24px', buttonRadius: 'system' })
  await check('#danger', { backgroundColor: (await inspect('#refDanger')).backgroundColor, buttonIntent: 'danger', height: '36px' })
  await check('#confirm', { backgroundColor: blue, height: '28px' })
  await check('#app .' + dsPrefix + '-input', { size: 'sm', treatment: 'subtle', intent: 'primary', height: '26px' })
  await check('#htmlLight', { backgroundColor: brand.backgroundColor })
  await check('#reset', await inspect('#refLegacy'))
  await check('#resetModern', await inspect('#reference'))
  await check('#custom', { height: '51px' })
  await check('#resetSize', { height: '32px' })
  await check('#instance', { backgroundColor: 'rgb(17, 34, 51)' })
  assert.deepEqual(await rgba('#palette'), [18, 100, 86, 255])
  const surface = `--${dsPrefix}-color-surface-accent-solid-high-default-bg`
  const value = (target, key) => page.locator(target).evaluate((el, name) => getComputedStyle(el).getPropertyValue(name).trim(), key)
  assert.equal(await value('#generated', '--alma-brand-ink'), '#123456')
  assert.equal(await value('#generated', '--alma-color-role-accent-500'), '#123456')
  assert.equal(await page.locator('#generated').evaluate(el => getComputedStyle(el).fontSize), '19px')
  assert.match(await page.locator('#generated').evaluate(el => getComputedStyle(el).fontFamily), /Arial/)
  assert.equal(await value('#plainText', '--alma-brand-ink'), '')
  assert.equal(await value('#plainText', '--alma-typography-body-md-fontsize'), await value('#base', '--alma-typography-body-md-fontsize'))
  assert.equal(await value('#editor', surface), '#91A7FF')
  assert.equal(await value('#brand', surface), await value('#base', `--${dsPrefix}-color-palette-blue-500`))
  for (const id of ['plain', 'brand', 'editor', 'confirm', 'danger']) {
    const ratio = await contrast('#' + id)
    console.log(id, 'contrast', ratio.toFixed(2))
    assert.ok(ratio >= 4.5)
  }
  for (const [target, reference] of [['#brand', '#modern'], ['#editor', '#reference']]) {
    await page.hover(reference)
    const hover = (await inspect(reference)).backgroundColor
    await page.mouse.down()
    const pressed = (await inspect(reference)).backgroundColor
    await page.mouse.up()
    await page.hover(target)
    await check(target, { backgroundColor: hover })
    assert.ok(await contrast(target) >= 4.5, target + ' hover contrast')
    await page.mouse.down()
    await check(target, { backgroundColor: pressed })
    assert.ok(await contrast(target) >= 4.5, target + ' pressed contrast')
    await page.mouse.up()
  }
  await page.hover('#custom')
  await check('#custom', { backgroundColor: 'rgb(18, 52, 86)' })
  await page.focus('#tiny')
  assert.equal(await page.evaluate(() => document.activeElement.id), 'tiny')
  await page.keyboard.press('Space')
  await page.keyboard.press('Enter')
  assert.equal(await page.textContent('#clicks'), '2')
  assert.equal(await page.getAttribute('#tiny', 'aria-pressed'), 'false')
  const glyph = await page.locator('#tiny svg').first().boundingBox()
  assert.ok(glyph.width > 0 && glyph.width <= 14)
  await page.click('#confirm')
  await page.locator('#local [role=dialog] #inside').waitFor({ timeout: 4000 })
  await check('#inside', { height: '28px', backgroundColor: blue })
  assert.equal(await page.getAttribute('html', 'data-theme'), null)
  await page.keyboard.press('Escape')
  await page.locator('#inside').waitFor({ state: 'hidden' })
  const font = `--${dsPrefix}-typography-display-lg-fontsize`
  const wide = await value('#sizeOnly', font)
  await page.setViewportSize({ width: 390, height: 800 })
  assert.notEqual(await value('#sizeOnly', font), wide)
  assert.equal(await value('#sizeOnly', font), await value('html', font))
  await page.click('#change')
  assert.equal(await value('#generated', '--alma-color-role-accent-500'), '#8B5CF6')
  assert.equal(await value('#generated', '--alma-brand-ink'), '#8B5CF6')
  assert.equal(await value('#generated', '--alma-color-palette-ocean-500'), '#123456')
  await page.mouse.move(380, 790)
  await check('#brand', { backgroundColor: blue })
  await check('#editor', { backgroundColor: brand.backgroundColor, height: (await inspect('#refSmall')).height })
  await check('#confirm', { backgroundColor: brand.backgroundColor, height: '44px' })
  await check('#sizeOnly', { color: (await inspect('#modern')).color })
  await check('#resetModern', await inspect('#reference'))
  assert.equal(await page.evaluate(() => document.body.style.cssText), '')
} finally {
  await browser.close()
}
