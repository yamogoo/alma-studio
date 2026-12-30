import assert from 'node:assert/strict'
import { pair, compare } from './kitPair.mjs'

const { fixture, registry, mount } = await pair('select')
const recipe = registry.componentRecipes.find(r => r.id === fixture.component)
assert.deepEqual(recipe.slots, fixture.parts)
assert.deepEqual(Object.keys(recipe.styles.size), fixture.sizes)

function measure(scope, dir) {
  const panel = Array.from(scope.querySelectorAll('[role=listbox]')).find(el => el.checkVisibility())?.closest('.alma-select__content')
  if (!panel?.getBoundingClientRect().height) throw Error('Missing open panel')
  const trigger = scope.querySelector('.alma-select__trigger[aria-expanded=true]')
  const selected = panel.querySelector('[role=option][aria-selected=true]')
  const disabled = panel.querySelector('[role=option][aria-disabled=true], [role=option][data-disabled]')
  const probe = document.createElement('span')
  scope.append(probe)
  function check(element, property, token) {
    const name = '--alma-' + token
    const style = getComputedStyle(probe)
    if (!style.getPropertyValue(name).trim()) throw Error('Missing token ' + token)
    probe.style.display = 'block'
    probe.style[property] = 'var(' + name + ')'
    const result = getComputedStyle(element)[property]
    if (result !== style[property]) throw Error(token + ' expected ' + style[property] + ' got ' + result)
  }
  check(trigger, 'backgroundColor', 'color-itemsurface-item-solid-default-bg')
  check(trigger, 'color', 'color-text-primary-fg')
  check(trigger, 'height', 'sizing-archetype-control-md-height')
  check(panel, 'backgroundColor', 'color-composition-popover-bg')
  check(panel, 'borderTopColor', 'color-composition-popover-border')
  check(selected, 'backgroundColor', 'color-controlsurface-accent-solid-selected-bg')
  check(selected, 'color', 'color-controlsurface-accent-solid-selected-fg')
  check(selected, 'minHeight', 'sizing-archetype-control-md-height')
  check(disabled, 'color', 'color-text-disabled-fg')
  probe.remove()
  const properties = ['backgroundColor', 'color', 'borderRadius', 'height', 'padding', 'direction']
  return [trigger, panel, selected, disabled].flatMap(el => {
    const css = getComputedStyle(el)
    if (css.direction !== dir) throw Error(el.className + ' unexpected direction ' + css.direction)
    return properties.map(key => css[key])
  })
}

async function exercise(page, kit) {
  await mount(page, kit, fixture)
  await page.addStyleTag({ content: '#nested { width: 20rem }' })
  const scope = page.locator('#nested')
  const trigger = example => page.getByRole('combobox', { name: example.label, exact: true })
  const list = page.getByRole('listbox')
  const key = name => page.keyboard.press(name)
  const result = []
  await page.mouse.move(0, 0)
  await page.locator('#before').focus()
  await key('Tab')
  for (const example of fixture.cases) {
    const control = trigger(example)
    if (example.disabled) {
      assert.ok(await control.isDisabled())
      assert.ok(await page.locator('#after').evaluate(el => el.matches(':focus')))
      continue
    }
    await control.waitFor()
    assert.ok(await control.evaluate(el => el.matches(':focus-visible') && getComputedStyle(el).outlineWidth !== '0px'))
    const option = key => fixture.items.find(item => item.value === key).label
    assert.ok((await control.innerText()).includes(option(example.initial)))
    assert.equal(await list.count(), 0)
    await key('Enter')
    await list.waitFor()
    await page.waitForFunction(() => document.activeElement?.closest('[role=listbox],[role=option]'))
    assert.equal(await list.count(), 1)
    assert.equal(await list.evaluate(el => el.closest('[data-theme]')?.id), 'nested')
    assert.equal(await page.getByRole('option').count(), fixture.items.length)
    for (const theme of registry.axes.appearance.contexts) for (const density of registry.axes.density.contexts) {
      const dir = density === 'compact' ? 'rtl' : 'ltr'
      await page.evaluate(dir => window.Pair.direction(dir), dir)
      await scope.evaluate((el, axes) => {
        Object.assign(el.dataset, axes)
      }, { theme, density, platform: 'web' })
      result.push([await scope.evaluate(measure, dir)])
    }
    const paints = await scope.evaluate((el, { initial, changed, local }) => {
      const panel = Array.from(el.querySelectorAll('[role=listbox]')).find(el => el.checkVisibility())?.closest('.alma-select__content')
      const trigger = el.querySelector('[aria-expanded=true]')
      const name = id => '--alma-color-' + id.replaceAll('.', '-')
      const ref = id => 'var(' + name(id) + ')'
      const get = () => [getComputedStyle(trigger).color, getComputedStyle(panel).color]
      const before = get()
      panel.style.setProperty(name(initial), ref(local))
      const pinned = get()
      el.style.setProperty(name(initial), ref(changed))
      const next = get()
      panel.style.removeProperty(name(initial))
      const cleared = get()
      el.style.removeProperty(name(initial))
      return [before, pinned, next, cleared]
    }, fixture.composition)
    assert.equal(paints[0][0], paints[0][1])
    assert.notEqual(paints[0][1], paints[1][1])
    assert.notEqual(paints[0][0], paints[2][0])
    assert.equal(paints[1][1], paints[2][1])
    assert.equal(paints[3][0], paints[3][1])
    await key('Escape')
    await list.waitFor({ state: 'hidden' })
    await page.waitForFunction(() => document.activeElement?.matches('[role=combobox]'))
    assert.ok(await control.evaluate(el => el.matches(':focus')))
    assert.ok((await control.innerText()).includes(option(example.initial)))
    await key('Enter')
    await list.waitFor()
    await page.waitForFunction(() => document.activeElement?.closest('[role=listbox],[role=option]'))
    await key('ArrowDown')
    await page.waitForFunction(() => document.querySelector('[role=option][data-highlighted]:not([aria-selected=true])'))
    // Base UI allows a disabled option to receive focus for announcement.
    // Ark skips it. Neither may commit it.
    if (await page.locator('[role=option][data-highlighted][data-disabled]').count()) {
      await key('Enter')
      assert.equal(await list.count(), 1)
      assert.ok((await control.innerText()).includes(option(example.initial)))
      await key('ArrowDown')
    }
    await page.waitForFunction(label => document.querySelector('[role=option][data-highlighted]')?.textContent.includes(label), option(example.next))
    await key('Enter')
    await list.waitFor({ state: 'hidden' })
    await page.waitForFunction(() => document.activeElement?.matches('[role=combobox]'))
    assert.ok(await control.evaluate(el => el.matches(':focus')))
    assert.ok((await control.innerText()).includes(option(example.next)))
    const events = await page.evaluate(() => window.Pair.events.splice(0))
    assert.equal(events.filter(x => x === 'open').length, fixture.events.opened)
    assert.equal(events.filter(x => x === 'close').length, fixture.events.closed)
    assert.equal(events.filter(x => x === example.next).length, fixture.events.changed)
    assert.equal(events.length, fixture.events.opened + fixture.events.closed + fixture.events.changed)
    await key('Tab')
  }
  return result
}

await compare(fixture, fixture.cases, exercise)
