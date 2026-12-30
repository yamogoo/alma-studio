import { chromium } from 'playwright'
import { build } from 'vite'
import { build as bundle } from 'esbuild'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { initialize, latestCoreRevision, readRegistry, webFiles, tokenRegistry } from '@alma-tokens/compiler'

export async function pair(component) {
  const fixture = JSON.parse(await readFile('../../integrations/shadcn/fixtures/' + component + '.json', 'utf8'))
  const config = initialize({}).config
  const registry = readRegistry(config)
  const tokens = webFiles(tokenRegistry(config), { prefix: 'alma' })
  const files = webFiles(registry, { prefix: 'alma' })
  const { controlSurface, inputSurface } = registry.surfaceContracts
  const policy = { revision: latestCoreRevision, intents: controlSurface.intents, inputIntents: inputSurface.intents }
  const { output } = await build({ logLevel: 'error', build: {
    write: false, cssCodeSplit: false, rollupOptions: {
      input: 'tests/' + component + 'Pair.fixture.ts', preserveEntrySignatures: 'strict',
      output: { format: 'iife', name: 'Pair', inlineDynamicImports: true },
    },
  } })
  // A clean installation uses the same fixture copied outside the workspace.
  const consumer = process.env.ALMA_KIT_CONSUMER
  const source = join(consumer ?? '../shadcn/tests', component + '.fixture.tsx')
  const stylesheet = consumer
    ? createRequire(source).resolve('@alma-tokens/shadcn/styles.css')
    : '../shadcn/dist/styles.css'
  const react = await bundle({
    entryPoints: [source],
    bundle: true, globalName: 'Pair', write: false, jsx: 'automatic', metafile: true,
    define: { 'process.env.NODE_ENV': '"production"' },
  })
  const imports = Object.keys(react.metafile.inputs)
  const included = Object.entries(react.metafile.outputs).flatMap(([, output]) =>
    Object.entries(output.inputs).filter(([, detail]) => detail.bytesInOutput).map(([file]) => file))
  if (consumer) {
    assert.ok(included.some(file => file.includes('/@alma-tokens/shadcn/dist/')))
    assert.ok(!included.some(file => /tailwindcss|alma-ui|@alma-tokens\/compiler|@vue\//.test(file)))
    console.log('Isolated consumer', component, included.length, 'modules')
  }
  if (component === 'dialog' || component === 'select') {
    assert.ok(included.some(file => file.includes('/@base-ui/react/' + component + '/')))
  }
  assert.ok(!imports.some(file => file.includes('/vue/') || file.includes('@radix-ui/')))
  const kits = {
    react: { script: react.outputFiles[0].text, css: await readFile(stylesheet, 'utf8') },
    vue: {
      script: output.find(f => f.type === 'chunk').code,
      base: output.find(f => f.fileName.endsWith('.css')).source,
      css: [...(component === 'dialog' ? ['button', 'select'] : [component]).flatMap(id =>
        [files['components/' + id + '.css'], files['overrides/' + id + '.css']])].join('\n'),
    },
  }
  async function mount(page, kit, examples) {
    page.setDefaultTimeout(5000)
    await page.setContent('<div id="app"></div>')
    const theme = kit === 'react' ? tokens : files
    await page.addStyleTag({ content: [kits[kit].base, theme['tokens.css'], theme['themes.css'], kits[kit].css,
      '*{transition:none!important;animation:none!important}'].join('\n') })
    await page.addScriptTag({ content: kits[kit].script })
    await page.evaluate(options => window.Pair.mount(options), { examples, controlSurface: policy })
    const host = page.locator('#app [data-theme]').first()
    await host.waitFor()
    return host
  }
  async function standaloneVue(page) {
    await page.setContent('<div id="app"></div>')
    await page.addStyleTag({ content: kits.vue.base })
    await page.addScriptTag({ content: kits.vue.script })
    await page.evaluate(() => window.Pair.standalone())
  }
  return { fixture, registry, mount, standaloneVue }
}

export async function compare(fixture, examples, exercise) {
  const browser = await chromium.launch()
  try {
    const issues = []
    const runs = {}
    for (const kit of ['react', 'vue']) {
      const context = await browser.newContext({ reducedMotion: 'reduce' })
      const page = await context.newPage()
      page.on('pageerror', error => issues.push(error.message))
      runs[kit] = await exercise(page, kit)
      await context.close()
      assert.deepEqual(issues, [])
      console.log(kit, examples.length, 'examples across appearance and density, activation and composition passed')
    }
    assert.equal(runs.react.length, runs.vue.length)
    for (const [index, run] of runs.react.entries()) {
      assert.equal(run.length, runs.vue[index].length)
      for (const [i, values] of run.entries()) {
        assert.deepEqual(values, runs.vue[index][i], 'context ' + index + ' ' + (examples[i]?.id ?? i))
      }
    }
    console.log(fixture.component, 'pair revision', fixture.revision, 'passed')
  } finally {
    await browser.close()
  }
}
