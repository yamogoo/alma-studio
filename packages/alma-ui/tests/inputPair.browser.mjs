import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { webFiles } from '@alma-tokens/compiler'
import { pair, compare } from './kitPair.mjs'

const { fixture, registry, mount, standaloneVue } = await pair('input')
const recipe = registry.componentRecipes.find(r => r.id === fixture.component)
assert.deepEqual(recipe.slots, fixture.parts)
assert.deepEqual(Object.keys(recipe.styles.size), fixture.sizes)
assert.deepEqual(registry.surfaceContracts.inputSurface.intents, fixture.intents)
const examples = [...fixture.cases]
for (const intent of fixture.intents) for (const treatment of fixture.treatments) {
  for (const state of fixture.states) for (const validation of fixture.validation) {
    const id = [intent, treatment, state, validation].join('-')
    examples.push({ id, label: id, size: fixture.sizes[examples.length % fixture.sizes.length], intent, treatment, state, validation })
  }
}

function measure(host, { examples, fixture }) {
  const probe = document.createElement('span')
  host.append(probe)
  const expected = getComputedStyle(probe)
  const results = []
  for (const example of examples) {
    const { id, intent, treatment, size, validation } = example
    const input = document.getElementById(id)
    const actual = getComputedStyle(input.parentElement)
    const field = getComputedStyle(input)
    const state = example.disabled ? 'disabled' : example.state ?? 'default'
    const source = '--alma-color-inputsurface-' + intent + '-' + treatment + '-'
    const ink = source + (state === 'disabled' ? 'disabled' : 'default') + '-fg'
    const bg = source + state + '-bg'
    const feedback = fixture.feedback[validation]
    const edge = feedback && state !== 'disabled'
      ? '--alma-color-feedback-' + feedback + '-border-' + (state === 'pressed' ? 'default' : state)
      : source + state + '-border'
    const geometry = '--alma-sizing-archetype-' + fixture.geometry + '-' + size
    const height = size === 'sm' ? `calc(var(${geometry}-height) + var(--alma-sizing-spacing-2))` : `var(${geometry}-height)`
    for (const token of [ink, ink + '-placeholder', bg, edge, geometry + '-height', geometry + '-gap']) {
      if (!expected.getPropertyValue(token).trim()) throw Error(id + ' missing ' + token)
    }
    probe.style.cssText = `display:block;background:var(${bg});color:var(${ink});border-color:var(${edge});
      height:${height};gap:var(${geometry}-gap);outline-color:var(${ink}-placeholder)`
    const keys = ['backgroundColor', 'color', 'borderTopColor', 'height', 'gap']
    for (const key of keys) {
      if (actual[key] !== expected[key]) throw Error([id, key, actual[key], 'expected', expected[key]].join(' '))
    }
    if (field.color !== expected.color || getComputedStyle(input, '::placeholder').color !== expected.outlineColor) {
      throw Error(id + ' text or placeholder')
    }
    if ((input.getAttribute('aria-invalid') === 'true') !== (validation === 'invalid')) throw Error(id + ' invalid semantics')
    if (state === 'focused' && actual.outlineWidth === '0px') throw Error(id + ' missing ring')
    results.push([...keys, 'width', 'padding', 'borderRadius', 'opacity', 'outlineWidth'].map(key => actual[key])
      .concat(field.width, field.height, field.padding, field.font, field.caretColor))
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

  const field = name => page.getByRole('textbox', { name, exact: true })
  const title = field('Title'), search = field('Search')
  await page.locator('#before').focus()
  await page.keyboard.press('Tab')
  assert.ok(await title.evaluate(el => el.matches(':focus-visible') && getComputedStyle(el.parentElement).outlineWidth !== '0px'))
  await title.pressSequentially('One')
  assert.equal(await title.inputValue(), 'One')
  assert.equal(await title.getAttribute('data-changes'), '3')
  assert.equal(await title.evaluate(el => el.parentElement.dataset.filled), 'true')
  await title.fill('')
  assert.equal(await title.evaluate(el => el.parentElement.dataset.filled), 'false')
  assert.equal(await search.inputValue(), 'Find')
  await search.fill('Edited')
  assert.equal(await search.inputValue(), 'Edited')
  assert.equal(await search.getAttribute('data-changes'), '1')
  await page.keyboard.press('Tab')
  const locked = field('Identifier')
  assert.ok(await locked.evaluate(el => el.matches(':focus')))
  await page.keyboard.type('x')
  assert.equal(await locked.inputValue(), 'Saved')
  assert.ok(await field('Disabled').isDisabled())
  await page.locator('#before').focus()
  for (const theme of registry.axes.appearance.contexts) {
    const paints = await host.evaluate((node, { theme, composition }) => {
      node.dataset.theme = theme
      const first = node.querySelector('#title'), second = node.querySelector('#neutral-outline-default-none')
      const { initial, changed, local, reset } = composition
      const token = id => '--alma-color-' + id.toLowerCase().replaceAll('.', '-')
      const key = token(initial)
      const probe = document.createElement('span')
      node.append(probe)
      const check = (child, sibling) => {
        const get = el => getComputedStyle(el).color
        for (const [el, id] of [[first, child], [second, sibling]]) {
          probe.style.color = 'var(' + token(id) + ')'
          if (get(el) !== get(probe)) throw Error(el.id + ' did not inherit ' + id)
        }
        return [get(first), get(second)]
      }
      const before = check(initial, initial)
      first.parentElement.style.setProperty(key, 'var(' + token(local) + ')')
      const pinned = check(local, initial)
      node.style.setProperty(key, 'var(' + token(changed) + ')')
      const after = check(local, changed)
      first.parentElement.style.removeProperty(key)
      const cleared = check(reset, changed)
      node.style.removeProperty(key)
      probe.remove()
      return [before, pinned, after, cleared]
    }, { theme, composition: fixture.composition })
    assert.notEqual(paints[0][1], paints[2][1])
    assert.notEqual(paints[1][0], paints[3][0])
    result.push(paints)
  }
  if (kit === 'vue') {
    // A project saved before the paired adaptation can still override the
    // standalone selector by its existing rule ID, even on an InputSurface.
    const profile = JSON.parse(await readFile('contracts/recipes.json', 'utf8'))
    const saved = { when: { rule: 'f07af36d023595cb72cd4337' }, set: { root: { opacity: { token: 'opacity/64' } } } }
    const recipeOverrides = { version: 2, appearances: { light: { 'vue.Input': [saved] } } }
    const files = webFiles({ ...registry, recipeOverrides }, { prefix: 'alma' }, undefined, undefined, profile)
    const sheet = files['overrides/vue-input.css']
    assert.match(sheet, /opacity:var\(--alma-opacity-alpha-64\)/)
    await host.evaluate(el => { el.dataset.theme = 'light' })
    const opacity = () => field('Disabled').evaluate(el => getComputedStyle(el.parentElement).opacity)
    const before = await opacity()
    const style = await page.addStyleTag({ content: sheet })
    assert.equal(Number(await opacity()), Number(await host.evaluate(el => getComputedStyle(el).getPropertyValue('--alma-opacity-alpha-64'))))
    await style.evaluate(el => el.remove())
    assert.equal(await opacity(), before)
    const standalone = await page.context().newPage()
    await standaloneVue(standalone)
    const control = standalone.getByRole('textbox', { name: 'Standalone' })
    assert.ok(await control.isDisabled())
    const standaloneProfile = await control.evaluate(input => {
      const css = getComputedStyle(input.parentElement)
      const opacity = css.getPropertyValue('--alma-opacity-disabled').trim()
      return { opacity, actual: css.opacity, owner: input.parentElement.dataset.surfaceOwner }
    })
    assert.equal(standaloneProfile.owner, undefined)
    assert.notEqual(standaloneProfile.opacity, '')
    assert.equal(Number(standaloneProfile.actual), Number(standaloneProfile.opacity))
    console.log('Standalone Vue disabled opacity', standaloneProfile)
    await standalone.close()
  }
  return result
}

await compare(fixture, examples, exercise)
