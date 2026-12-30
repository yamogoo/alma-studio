import {expect, it} from 'vitest'
import {initialize, readRegistry, webFiles} from '../src'
import {renderTokens} from '../src/editor/dtcg/css'
import {bindCompositionPaint} from '../src/editor/dtcg/compositionPaint'
import {validateCssGraph} from '@alma-tokens/core-tokens/css-scopes'

const path = 'theme/default/archetypes/itemSurface/intent/item/treatment/solid/state/selected/background'
const bg = '--test-color-itemsurface-item-solid-selected-bg'
const inverse = '--test-recipe-inverse-color-itemsurface-item-solid-selected-bg'
const input = '--test-color-inputsurface-neutral-solid-default-bg'
const contexts = ['light', 'dark', 'alma-frost-light', 'alma-frost-dark']

it('projects only registered paint and its varying dependencies, preserving zero and live aliases', () => {
  const rows = contexts.map((context, i) => ({ context, values: new Map([
    [bg, 'var(--test-source)'], ['--test-source', 'var(--test-alias)'],
    ['--test-alias', 'var(--test-pigment-' + i + ')'],
    ...contexts.map((_, n): [string, string] => ['--test-pigment-' + n, String(n)]),
    [input, 'var(--test-alias)'], [bg + '-paint-opacity', String(i)],
  ]) }))
  bindCompositionPaint(rows, new Map([[path, bg], ['unrelated', input]]), 'test')
  for (const [i, {values}] of rows.entries()) {
    validateCssGraph(values)
    expect(values.get(inverse)).toBe('var(--test-recipe-inverse-source)')
    expect(values.get('--test-recipe-inverse-source')).toBe('var(--test-recipe-inverse-alias)')
    expect(values.get('--test-recipe-inverse-alias')).toBe('var(--test-pigment-' + (i ^ 1) + ')')
    expect(values.get(inverse + '-paint-opacity')).toBe(String(i ^ 1))
    expect(values.get(bg)).toBe('var(--test-source)')
    expect(values.get(input)).toBe('var(--test-alias)')
    expect(values.has('--test-recipe-inverse-color-inputsurface-neutral-solid-default-bg')).toBe(false)
  }
  expect(() => bindCompositionPaint([{context:'light',values:new Map([[bg,'initial']])}], new Map([[path,bg]]), 'test'))
    .toThrow('Missing paired appearance dark')
})

it('preserves the Core 53 registry and default export, including the original public names', () => {
  const registry = readRegistry(initialize({revision:53}).config)
  const options = {prefix:'test'}
  const original = renderTokens(registry, options)
  const candidate = renderTokens(registry, options, 'referenced', true)
  expect(candidate.names).toEqual(original.names)
  expect(candidate.tokens).toEqual(original.tokens)
  expect(original.css).not.toContain('recipe-inverse-')
  expect(candidate.declarations.has('--test-recipe-inverse-color-layout-sidebar-default-bg')).toBe(true)
  expect(candidate.declarations.has(inverse)).toBe(true)
  expect(candidate.declarations.has('--test-recipe-inverse-color-cardsurface-panel-solid-default-fg-low')).toBe(true)
  for (const [name, value] of original.declarations) expect(candidate.declarations.get(name)).toBe(value)
  const files = webFiles(registry, options, {
    themes:true, semantic:true, foundations:true, recipes:false, components:false, overrides:false, compositionIntents:true,
  })
  expect(files['themes.css']).toEqual(candidate.themes)
  expect(files['tokens.css']).toEqual(candidate.base)
  const preview = renderTokens(registry, options, 'preview', true)
  for (const mode of contexts) {
    const scope = preview.conditions.get('[data-theme="' + mode + '"]')!
    expect(scope.has(inverse)).toBe(true)
    validateCssGraph(new Map([...preview.declarations,...scope]))
  }
}, 90000)
