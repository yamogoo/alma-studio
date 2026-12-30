import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { pair } from './kitPair.mjs'

const { fixture, registry, mount } = await pair('button')
const recipe = registry.componentRecipes.find(r => r.id === fixture.component)
assert.deepEqual(recipe.slots, fixture.parts)
assert.deepEqual(Object.keys(recipe.styles.size), fixture.sizes)
assert.deepEqual([...registry.surfaceContracts.controlSurface.intents].sort(), fixture.intents)
const examples = [...fixture.cases]
for (const intent of fixture.intents) for (const treatment of fixture.treatments) {
  for (const state of fixture.states) {
    const id = [intent, treatment, state].join('-')
    examples.push({ id, label: id, size: fixture.sizes[examples.length % fixture.sizes.length], intent, treatment, state })
  }
}

// Resolve the expected tokens on an independent element in the same scope.
// CSS custom properties can contain relative colors, lengths and aliases.
function measure(host, { examples, fixture }) {
  const probe = document.createElement('span')
  host.append(probe)
  const expected = getComputedStyle(probe)
  const results = []
  for (const example of examples) {
    const { id, intent, treatment, state, size } = example
    const node = document.getElementById(id)
    const actual = getComputedStyle(node)
    const source = fixture.stateSources[state] ?? state ?? (example.disabled ? 'disabled' : example.pressed ? 'selected' : 'default')
    const color = '--alma-color-controlsurface-' + [intent, treatment, source].join('-')
    const geometry = '--alma-sizing-archetype-' + fixture.geometry + '-' + size
    const tokens = [color + '-bg', color + '-fg', color + '-border', geometry + '-height', geometry + '-radius', geometry + '-gap', geometry + '-borderwidth']
    for (const token of tokens) if (!expected.getPropertyValue(token).trim()) throw Error(id + ' missing ' + token)
    probe.style.cssText = `display:block;background:var(${color}-bg);color:var(${color}-fg);
      box-shadow:inset 0 0 0 var(${geometry}-borderwidth) var(${color}-border);
      height:var(${geometry}-height);border-radius:var(${geometry}-radius);gap:var(${geometry}-gap)`
    const keys = ['backgroundColor', 'color', 'boxShadow', 'height', 'borderRadius', 'gap']
    for (const key of keys) {
      if (actual[key] !== expected[key]) throw Error([id, key, actual[key], 'expected', expected[key]].join(' '))
    }
    if (state === 'focused' && actual.outlineWidth === '0px') throw Error(id + ' missing focus')
    results.push([...keys, 'width', 'padding', 'font', 'opacity', 'outlineWidth'].map(key => actual[key]))
  }
  probe.remove()
  return results
}

async function exercise(page, kit) {
  const host = await mount(page, kit, examples)
  await page.mouse.move(0, 0)
  const result = []
  for (const theme of registry.axes.appearance.contexts) for (const density of registry.axes.density.contexts) {
    await host.evaluate((node, context) => Object.assign(node.dataset, context), { theme, density, platform: 'web' })
    result.push(await host.evaluate(measure, { examples, fixture }))
  }
  const save = page.getByRole('button', { name: 'Save changes', exact: true })
  assert.equal(await save.getAttribute('aria-pressed'), null)
  assert.equal(await save.locator('[data-slot=leading] .alma-button__icon').count(), 1)
  if (kit === 'react') assert.equal(await save.getAttribute('data-composed'), 'true')
  assert.equal(await page.getByRole('button', { name: 'Pin', exact: true }).getAttribute('aria-pressed'), 'true')
  await page.locator('#before').focus()
  await page.keyboard.press('Tab')
  assert.ok(await save.evaluate(el => el.matches(':focus-visible') && getComputedStyle(el).outlineWidth !== '0px'))
  const clicks = async node => Number(await node.getAttribute('data-clicks'))
  for (const key of ['Enter', 'Space']) {
    const count = await clicks(save)
    await page.keyboard.press(key)
    assert.equal(await clicks(save) - count, fixture.activation[key])
  }
  const blocked = page.getByRole('button', { name: 'Delete', exact: true })
  assert.ok(await blocked.isDisabled())
  await blocked.evaluate(el => el.click())
  assert.equal(await clicks(blocked), fixture.activation.disabled)
  await page.locator('#before').focus()
  await save.hover()
  await host.evaluate(measure, { examples: [{ ...examples[0], state: 'hover' }], fixture })
  await page.mouse.down()
  await host.evaluate(measure, { examples: [{ ...examples[0], state: 'pressed' }], fixture })
  await page.mouse.up()
  assert.equal(await clicks(save), 3)
  await page.mouse.move(0, 0)
  await page.locator('#before').focus()

  for (const theme of registry.axes.appearance.contexts) {
    await host.evaluate((node, theme) => { node.dataset.theme = theme }, theme)
    const paints = await host.evaluate((node, { initial, changed, local, reset }) => {
      const first = node.querySelector('#submit'), second = node.querySelector('#cancel')
      const bg = el => getComputedStyle(el).backgroundColor
      const reference = intent => 'var(--alma-color-controlsurface-' + intent + '-solid-default-bg)'
      const probe = document.createElement('span')
      node.append(probe)
      const check = (one, two) => {
        for (const [el, intent] of [[first, one], [second, two]]) {
          probe.style.background = reference(intent)
          if (bg(el) !== bg(probe)) throw Error(el.id + ' did not inherit ' + intent)
        }
        return [bg(first), bg(second)]
      }
      node.style.setProperty('--alma-button-bg', reference(initial))
      const before = check(initial, initial)
      second.style.setProperty('--alma-button-bg', reference(local))
      const pinned = check(initial, local)
      node.style.setProperty('--alma-button-bg', reference(changed))
      const after = check(changed, local)
      second.style.removeProperty('--alma-button-bg')
      const cleared = check(changed, reset)
      node.style.removeProperty('--alma-button-bg')
      probe.remove()
      return [before, pinned, after, cleared]
    }, fixture.composition)
    assert.notEqual(paints[0][0], paints[2][0])
    assert.notEqual(paints[1][1], paints[3][1])
    result.push(paints)
  }
  return result
}

const browser = await chromium.launch()
try {
  const issues = []
  const runs = {}
  for (const kit of ['react', 'vue']) {
    const page = await browser.newPage({ reducedMotion: 'reduce' })
    page.on('pageerror', error => issues.push(error.message))
    runs[kit] = await exercise(page, kit)
    await page.close()
    assert.deepEqual(issues, [])
    console.log(kit, examples.length, 'examples across appearance and density, activation and composition passed')
  }
  for (const [index, run] of runs.react.entries()) for (const [i, values] of run.entries()) {
    assert.deepEqual(values, runs.vue[index][i], 'context ' + index + ' ' + examples[i].id)
  }
  console.log('Button pair revision', fixture.revision, 'passed')
} finally {
  await browser.close()
}
