import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, webkit } from 'playwright'

const packageRoot = fileURLToPath(new URL('../', import.meta.url))
const exampleRoot = fileURLToPath(new URL('../../../apps/examples/tauri/dist/', import.meta.url))
const storyRoot = resolve(packageRoot, 'storybook-static')
const prefix = /dsPrefix = "([^"]+)"/.exec(await readFile(resolve(packageRoot, '../tokens/prefix.ts'), 'utf8'))[1]
const baseCss = await readFile(resolve(packageRoot, 'dist/styles.css'), 'utf8')
const runtimeCss = await readFile(resolve(packageRoot, 'dist/runtime.css'), 'utf8')
const contentTypes = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' }

// Each site uses absolute asset paths; mount it at its own local origin.
async function serve(directory) {
  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url, 'http://127.0.0.1')
      let file = resolve(directory, `.${decodeURIComponent(url.pathname)}`)
      if (file !== directory && !file.startsWith(directory + sep)) throw Error('Outside test site')
      if ((await stat(file)).isDirectory()) file = resolve(file, 'index.html')
      response.setHeader('Content-Type', contentTypes[extname(file)] ?? 'application/octet-stream')
      response.end(await readFile(file))
    } catch {
      response.writeHead(404).end()
    }
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  return { server, url: `http://127.0.0.1:${server.address().port}` }
}

const example = await serve(resolve(exampleRoot))
const story = await serve(storyRoot)
try {
  for (const [name, engine] of [['Chromium', chromium], ['WebKit', webkit]]) {
    const browser = await engine.launch({ headless: true })
    try {
      const page = await browser.newPage({ colorScheme: 'dark', viewport: { width: 1200, height: 800 } })
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      await page.goto(example.url)
      await page.waitForFunction(() => document.documentElement.dataset.almaRuntime === 'web' && document.body.textContent.includes('Runtime ready'))
      assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark')
      await page.getByRole('radiogroup', { name: 'Interface theme' }).getByText('Light', { exact: true }).click()
      assert.equal(await page.locator('html').getAttribute('data-theme'), 'light')
      await page.getByRole('radiogroup', { name: 'Interface theme' }).getByText('System', { exact: true }).click()
      assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark')
      await page.getByRole('textbox', { name: 'Project name' }).fill('Test project')
      await page.getByRole('button', { name: 'Save project name' }).click()
      assert.equal(await page.getByRole('heading', { level: 1 }).textContent(), 'Test project')
      assert.deepEqual(errors, [])

      // The browser-only Storybook mock uses the same production scope and theme code.
      await page.goto(`${story.url}/iframe.html?id=foundations-runtime-tauri--simulation&viewMode=story&args=host:macos;theme:dark;focused:!false;density:compact`)
      const preview = page.getByRole('region', { name: 'Simulated runtime' })
      await preview.waitFor()
      await preview.locator('button', { hasText: 'Open project' }).waitFor()
      await page.waitForFunction(() => document.querySelector('[aria-label="Simulated runtime"]')?.dataset.almaPlatform === 'macos')
      assert.equal(await preview.getAttribute('data-theme'), 'dark')
      assert.equal(await preview.getAttribute('data-density'), 'compact')
      assert.equal(await preview.getAttribute('data-alma-window-focused'), 'false')
      assert.equal(await preview.getAttribute('data-alma-foundation-profile'), 'desktop')
      assert.deepEqual(errors, [])

      await page.setContent(`<style>${baseCss}\n${runtimeCss}</style>
        <section data-density="compact"><div id="nested" data-alma-foundation-profile="mobile"></div><div id="explicit" data-alma-foundation-profile="mobile" data-density="compact"></div></section>
        <section id="desktop" data-alma-foundation-profile="desktop" data-density="default"></section>
        <section id="mobile" data-alma-foundation-profile="mobile" data-density="default"></section>`)
      const measure = (selector, variable) => page.locator(selector).evaluate((el, variable) => {
        const probe = document.createElement('i'); probe.style.display = 'block'; probe.style.width = `var(${variable})`; el.append(probe)
        return getComputedStyle(probe).width
      }, `--${prefix}-${variable}`)
      assert.equal(await measure('#desktop', 'sizing-size-6'), '36px')
      assert.equal(await measure('#mobile', 'sizing-size-6'), '44px')
      assert.equal(await measure('#nested', 'sizing-archetype-control-md-height'), await measure('#explicit', 'sizing-archetype-control-md-height'))
      assert.notEqual(await measure('#desktop', 'sizing-archetype-control-md-height'), await measure('#mobile', 'sizing-archetype-control-md-height'))
      const features = await page.evaluate(() => ({
        oklch: CSS.supports('color', 'oklch(0.5 0.1 30)'),
        relativeColor: CSS.supports('color', 'oklch(from red l c h / 0.5)'),
        colorMix: CSS.supports('color', 'color-mix(in oklch, red, blue)'),
        nesting: CSS.supports('selector(&)'), has: CSS.supports('selector(:has(*))'),
        scope: 'CSSScopeRule' in window, containerQueries: CSS.supports('container-type', 'inline-size'),
        backdropFilter: CSS.supports('backdrop-filter', 'blur(1px)'),
        dynamicViewport: CSS.supports('height', '100dvh'),
        logicalProperties: CSS.supports('padding-inline', '1px'),
        safeArea: CSS.supports('padding-top', 'env(safe-area-inset-top)'),
      }))
      assert.ok(features.oklch && features.relativeColor && features.colorMix && features.has && features.scope)
      console.log(`${name} browser fallback, mock runtime, profile scope and theme controls passed`, features)
    } finally { await browser.close() }
  }
} finally {
  example.server.close()
  story.server.close()
}
