import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { pair, compare } from './kitPair.mjs'

const { fixture, registry, mount } = await pair('dialog')
fixture.items = JSON.parse(await readFile('../../integrations/shadcn/fixtures/select.json', 'utf8')).items

function measure(scope) {
  const panel = scope.querySelector('[role=dialog]')
  const backdrop = scope.querySelector('.alma-dialog__backdrop')
  const popup = panel.querySelector('.alma-select__content')
  const selected = popup.querySelector('[aria-selected=true]')
  const proof = document.createElement('span')
  scope.append(proof)
  proof.style.display = 'block'
  const result = []
  function check(node, key, token) {
    const css = getComputedStyle(node)
    const expected = getComputedStyle(proof)
    const name = '--alma-' + token
    if (!expected.getPropertyValue(name).trim()) throw Error('Missing token ' + token)
    proof.style[key] = 'var(' + name + ')'
    if (css[key] !== expected[key]) throw Error([token, css[key], 'expected', expected[key]].join(' '))
    result.push(css[key])
  }
  check(backdrop, 'backgroundColor', 'color-composition-overlay-bg')
  check(panel, 'backgroundColor', 'color-composition-dialog-bg')
  check(panel, 'color', 'color-text-primary-fg')
  check(panel, 'borderTopColor', 'color-composition-dialog-border')
  check(panel, 'paddingTop', 'sizing-composition-dialog-inset')
  check(panel, 'borderRadius', 'sizing-composition-dialog-radius')
  check(panel.querySelector('.alma-dialog__title'), 'fontSize', 'typography-title-sm-fontsize')
  check(panel.querySelector('.alma-dialog__description'), 'color', 'color-text-secondary-fg')
  check(popup, 'backgroundColor', 'color-composition-popover-bg')
  check(selected, 'backgroundColor', 'color-controlsurface-accent-solid-selected-bg')
  check(selected, 'minHeight', 'sizing-archetype-control-md-height')
  for (const el of [panel, popup]) {
    const css = getComputedStyle(el)
    if (css.direction !== scope.dir) throw Error(el.className + ' direction ' + css.direction)
    result.push(css.width, css.direction)
  }
  proof.remove()
  return result
}

async function exercise(page, kit) {
  await mount(page, kit, fixture)
  const key = name => page.keyboard.press(name)
  const list = page.getByRole('listbox')
  const dialog = page.getByRole('dialog')
  const combo = page.getByRole('combobox', { name: fixture.nested.label, exact: true })
  const events = () => page.evaluate(() => window.Pair.events.splice(0))
  const focused = async locator => {
    await page.waitForFunction(el => el === document.activeElement, await locator.elementHandle())
  }
  async function open(trigger) {
    await trigger.focus()
    await key('Enter')
    await dialog.waitFor()
    await focused(combo)
    await key('Enter')
    await list.waitFor()
    await page.waitForFunction(() => document.activeElement?.closest('[role=listbox],[role=option]'))
    assert.equal(await dialog.getByRole('listbox').count(), 1)
    await page.waitForFunction(() => Array.from(document.querySelectorAll('[role=option]')).every(node => {
      const rect = node.getBoundingClientRect()
      return node.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2))
    }))
    assert.equal(await page.getByRole('option').count(), fixture.items.length)
  }
  const result = []
  for (const example of fixture.cases) {
    const scope = page.locator('#' + example.id)
    const trigger = page.getByRole('button', { name: example.name, exact: true })
    await open(trigger)
    if (kit === 'react') assert.ok(await dialog.evaluate(el => el.hasAttribute('data-open')))
    else assert.equal(await dialog.getAttribute('data-state'), 'open')
    assert.equal(await scope.getByRole('dialog', { name: example.name, exact: true }).count(), 1)
    assert.equal(await dialog.evaluate(el => el.ownerDocument.getElementById(el.getAttribute('aria-describedby'))?.textContent), fixture.description)
    assert.equal(await dialog.locator('button button').count(), 0)
    for (const theme of registry.axes.appearance.contexts) for (const density of registry.axes.density.contexts) {
      await scope.evaluate((el, axes) => Object.assign(el.dataset, axes), { theme, density, platform: 'web' })
      result.push([await scope.evaluate(measure)])
    }
    const paints = await scope.evaluate((node, { initial, changed, local }) => {
      const dialog = node.querySelector('[role=dialog]')
      const name = id => '--alma-color-' + id.replaceAll('.', '-')
      const key = name(initial)
      const ref = id => 'var(' + name(id) + ')'
      const bg = () => getComputedStyle(dialog).backgroundColor
      const first = bg()
      node.style.setProperty(key, ref(changed))
      const linked = bg()
      dialog.style.setProperty(key, ref(local))
      const pinned = bg()
      node.style.removeProperty(key)
      const after = bg()
      dialog.style.removeProperty(key)
      return [first, linked, pinned, after, bg()]
    }, fixture.composition)
    assert.notEqual(paints[0], paints[1])
    assert.notEqual(paints[1], paints[2])
    assert.equal(paints[2], paints[3])
    assert.equal(paints[0], paints[4])
    await key('Escape')
    await list.waitFor({ state: 'hidden' })
    assert.equal(await dialog.count(), 1)
    await focused(combo)
    await key('Escape')
    await dialog.waitFor({ state: 'hidden' })
    await focused(trigger)
    assert.deepEqual(await events(), fixture.events)

    await open(trigger)
    const item = fixture.items.find(item => item.value === fixture.nested.changed)
    await key('End')
    await page.waitForFunction(label => document.querySelector('[role=option][data-highlighted]')?.textContent.includes(label), item.label)
    await key('Enter')
    await list.waitFor({ state: 'hidden' })
    await focused(combo)
    assert.ok((await combo.innerText()).includes(item.label))
    const close = dialog.getByRole('button', { name: 'Close', exact: true })
    await key('Tab')
    await focused(close)
    await key('Enter')
    await dialog.waitFor({ state: 'hidden' })
    await focused(trigger)
    const committed = await events()
    assert.equal(committed.filter(id => id === item.value).length, 1)
    assert.deepEqual(committed.filter(id => id !== item.value), fixture.events)
  }
  await open(page.getByRole('button', { name: fixture.cases[0].name, exact: true }))
  await page.evaluate(() => window.Pair.dispose())
  await page.waitForFunction(() => !document.querySelector('[role=dialog],[role=listbox],.alma-dialog__backdrop'))
  return result
}

await compare(fixture, fixture.cases, exercise)
