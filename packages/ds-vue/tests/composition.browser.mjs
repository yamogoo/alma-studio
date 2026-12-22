import assert from 'node:assert/strict'
import { build } from 'vite'
import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'

const { output } = await build({
  logLevel: 'error',
  build: { write: false, cssCodeSplit: false, rollupOptions: {
    input: 'tests/composition.fixture.ts', output: { format: 'iife', inlineDynamicImports: true },
  } },
})
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 800 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(3000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.setContent('<body style="margin:0"><div id="app"></div></body>')
  await page.addStyleTag({ content: output.find(file => file.fileName.endsWith('.css')).source })
  await page.addScriptTag({ content: output.find(file => file.type === 'chunk').code })
  assert.deepEqual(errors, [])
  const trigger = page.getByRole('button', { name: 'Ran git status --short' })
  const code = page.locator('[data-slot=code-block-content]')
  await trigger.press('Enter')
  await code.waitFor()
  assert.equal(await trigger.getAttribute('aria-expanded'), 'true')
  assert.equal(await code.locator('b').count(), 0)
  assert.ok((await code.textContent()).startsWith('<b>untracked</b>'))
  assert.equal(await code.evaluate(el => el.scrollWidth <= el.clientWidth), true)
  const typography = await code.locator('code').evaluate(el => {
    const style = getComputedStyle(el)
    const token = key => style.getPropertyValue('--alma-typography-code-sm-' + key).trim()
    return {
      family: style.fontFamily,
      actual: [style.fontSize, style.lineHeight, style.fontWeight, style.letterSpacing],
      expected: ['fontsize', 'lineheight', 'fontweight', 'letterspacing'].map(token),
    }
  })
  assert.match(typography.family, /monospace/)
  assert.deepEqual(typography.actual.map(Number.parseFloat), typography.expected.map(Number.parseFloat))
  await page.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important}' })
  const otp = page.locator('.alma-input-otp .alma-input-group')
  const digits = otp.locator('.alma-input > input')
  assert.equal(await digits.count(), 6)
  await digits.first().click()
  await page.keyboard.type('012')
  assert.ok(await digits.nth(3).evaluate(el => el === document.activeElement))
  await digits.first().focus()
  await digits.first().evaluate(el => {
    const data = new DataTransfer()
    data.setData('text/plain', '098765')
    el.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: data }))
  })
  await page.waitForFunction(() => Array.from(document.querySelectorAll('.alma-input-otp__cells input'), el => el.value).join('') === '098765')
  await digits.last().press('Backspace')
  assert.equal(await digits.last().inputValue(), '')
  await page.evaluate(() => document.activeElement.blur())
  await page.mouse.move(0, 0)
  const snapshots = {}
  for (const theme of ['light', 'dark']) {
    await page.evaluate(theme => document.documentElement.dataset.theme = theme, theme)
    assert.ok(await otp.locator('.alma-input').evaluateAll(cells => {
      const base = getComputedStyle(document.querySelector('#app > .alma-input'))
      return cells.every(cell => {
        const style = getComputedStyle(cell)
        return style.height === style.width && style.height === base.height && style.backgroundColor === base.backgroundColor
      })
    }), 'PIN cells match the base Input in ' + theme)
    snapshots[theme] = await page.evaluate(() => {
      const props = ['height', 'padding', 'borderRadius', 'fontSize', 'lineHeight', 'fontWeight', 'backgroundColor', 'color', 'gap', 'borderTopWidth', 'width']
      const nodes = document.querySelectorAll('#app *[class], #app [data-slot]')
      return Object.fromEntries([...nodes].flatMap(el => {
        const s = getComputedStyle(el)
        const keys = [...el.classList].filter(k => k.startsWith('alma-')).map(k => k.slice(5))
        if (el.matches('select.alma-native-field')) keys.push('native-select-control')
        if (el.matches('.alma-input-otp__cells input:first-child')) keys.push('input-otp-slot')
        return keys.map(key => [key, Object.fromEntries(props.map(p => [p, s[p]]))])
      }))
    })
  }
  if (process.env.ALMA_MEASUREMENTS) writeFileSync(process.env.ALMA_MEASUREMENTS, JSON.stringify(snapshots))
  for (const theme of Object.values(snapshots)) {
    assert.equal(theme.button.height, '32px')
    assert.equal(theme.input.height, '32px')
    assert.equal(theme.badge.height, '20px')
    assert.equal(theme['code-block-content'].padding, '12px')
    assert.equal(theme['trace-line'].gap, '8px')
  }
  assert.notEqual(snapshots.dark.button.backgroundColor, snapshots.light.button.backgroundColor)
  await trigger.press('Space')
  await code.waitFor({ state: 'hidden' })
  const files = page.getByRole('separator', { name: 'Resize files' })
  const preview = page.getByRole('separator', { name: 'Resize preview' })
  assert.equal(await files.locator('.alma-resizable__grip').count(), 1)
  assert.equal(await preview.getAttribute('aria-orientation'), 'horizontal')
  await files.press('End')
  assert.equal(await files.getAttribute('aria-valuenow'), '75')
  await files.press('Home')
  assert.equal(await files.getAttribute('aria-valuenow'), '20')
  await files.press('ArrowRight')
  assert.equal(await files.getAttribute('aria-valuenow'), '21')
  await preview.press('ArrowDown')
  assert.equal(await preview.getAttribute('aria-valuenow'), '51')
  for (const [locator, dx, dy] of [[files, 80, 0], [preview, 0, 20]]) {
    const before = Number(await locator.getAttribute('aria-valuenow'))
    const { x, y, width, height } = await locator.boundingBox()
    await page.mouse.move(x + width / 2, y + height / 2)
    await page.mouse.down()
    await page.mouse.move(x + width / 2 + dx, y + height / 2 + dy, { steps: 5 })
    await page.mouse.up()
    const extent = await locator.evaluate(el => {
      const group = el.closest('[data-slot=resizable-panel-group]')
      return group.dataset.orientation === 'horizontal' ? group.clientWidth : group.clientHeight
    })
    const delta = Number(await locator.getAttribute('aria-valuenow')) - before
    assert.ok(Math.abs(delta * extent / 100 - (dx || dy)) < 1)
  }
  await page.setViewportSize({ width: 600, height: 800 })
  await page.waitForFunction(() => Math.abs(document.querySelector('.alma-resizable__bound').clientWidth - 186) <= 1)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
