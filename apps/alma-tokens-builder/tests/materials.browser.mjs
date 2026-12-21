import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { preview } from 'vite'

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 1520, height: 960 } })
const errors = []
page.on('pageerror', e => errors.push(e.message))
page.setDefaultTimeout(18000)
const button = name => page.getByRole('button', { name, exact: true }).first()
const nav = name => page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('button', { name, exact: true }).first().click()
const settings = page.locator('.materials')
const edit = async (key, value) => {
  const input = settings.locator('input[aria-label="' + key + '"]')
  await input.fill(value)
  await input.press('Tab')
}
try {
  await page.goto(server.resolvedUrls.local[0])
  await nav('Materials')
  await edit('refraction', '0.22')
  await settings.locator('[data-renderer=webgl]').waitFor()
  await settings.getByRole('button', { name: /Popover/ }).click()
  await settings.getByRole('group', { name: 'Material', exact: true }).locator('[data-part=trigger]').click()
  await page.getByRole('option', { name: /floatingChrome/ }).click()
  await edit('dispersion', '0')
  const value = () => settings.locator('input[aria-label=dispersion]').inputValue()
  await settings.locator('.parameter').filter({ hasText: 'dispersion' }).getByRole('button', { name: /Reset/ }).click()
  assert.equal(Number(await value()), .15)
  await button('Undo').click()
  assert.equal(Number(await value()), 0)
  await button('Redo').click()
  assert.equal(Number(await value()), .15)
  await edit('dispersion', '0')
  await page.waitForTimeout(1300)
  await page.reload()
  await nav('Materials')
  await settings.getByRole('button', { name: /Popover/ }).last().click()
  assert.equal(Number(await value()), 0)
  assert.equal(Number(await settings.locator('input[aria-label=refraction]').inputValue()), .22)
  await nav('Editor')
  const frame = page.frameLocator('.system-preview-frame')
  await frame.locator('.product-canvas').waitFor({ timeout: 60000 })
  await button('Add FloatingToolbar').click()
  const root = frame.locator('[data-composition=floatingToolbar]').first()
  await root.locator('[data-material=floatingChrome][data-renderer=webgl]').waitFor()
  assert.equal(await root.locator('[data-material-layer]').count(), 1)
  await page.getByRole('group', { name: 'Editor mode' }).getByText('Materials').click()
  await frame.locator('[data-renderer=webgl]').waitFor()
  await frame.getByRole('button', { name: 'Settings' }).click()
  await frame.locator('[role=dialog] [data-renderer=webgl]').waitFor()
  await button('Brand docs').click()
  const [file] = await Promise.all([page.waitForEvent('download'), button('Product JSON').click()])
  const data = JSON.parse(await readFile(await file.path(), 'utf8'))
  assert.equal(data.surfaceMaterials.parts.Popover.dark.values.dispersion, 0)
  assert.equal(data.surfaceMaterials.parts.Popover.light.values.refraction, .22)
  assert.equal(data.agent.components.floatingToolbar.sample.roots[0].props.material, 'floatingChrome')
  data.$extensions = { 'example.design': { opaque: [0, false] } }
  await page.locator('input[aria-label="Product JSON file"]').setInputFiles({
    name: 'roundtrip.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)),
  })
  await button('Replace canvas').click()
  await root.locator('[data-material=floatingChrome][data-renderer=webgl]').waitFor()
  await button('Brand docs').click()
  const [again] = await Promise.all([page.waitForEvent('download'), button('Product JSON').click()])
  const restored = JSON.parse(await readFile(await again.path(), 'utf8'))
  assert.deepEqual(restored.surfaceMaterials, data.surfaceMaterials)
  assert.deepEqual(restored.product, data.product)
  assert.deepEqual(restored.$extensions, data.$extensions)
  assert.deepEqual(errors, [])
  console.log('Materials editor, Reset, undo/redo, reload, FloatingToolbar, Editor WebGL and Product DS round trip passed')
} catch (e) {
  console.error(errors)
  await page.screenshot({ path: '/tmp/alma-editor.png' })
  throw e
} finally {
  await browser.close()
  await new Promise(resolve => server.httpServer.close(resolve))
}
