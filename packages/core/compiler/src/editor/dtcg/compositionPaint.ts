import { references, scopeDeclarations, type Declarations } from '@alma-tokens/core-tokens/css-scopes'
import { compositionVariable } from '@alma-tokens/tokens/recipe-facets'
import { CARD_SURFACE_ROOT } from '../../semanticPath'
import { itemRoot } from '../classicAppearance'

const pairs = new Map([
  ['light', 'dark'], ['dark', 'light'],
  ['alma-frost-light', 'alma-frost-dark'], ['alma-frost-dark', 'alma-frost-light'],
])

/** Project already compiled expressions. Keep invariant inputs live and route
 * appearance-dependent references through the paired scope, including aliases
 * whose own expressions happen to match in every appearance. */
export function bindCompositionPaint(
  contexts: { context: string; values: Declarations }[], names: Map<string, string>, prefix: string,
) {
  const sources = new Map(contexts.map(({ context, values }) => [context, values]))
  const roots = new Set<string>()
  for (const [id, name] of names) {
    if (id.startsWith(CARD_SURFACE_ROOT + '/intent/panel/') || id.startsWith(itemRoot)
      || ['separator-default-border','layout-sidebar-default-bg'].some(role => name === '--' + prefix + '-color-' + role)) roots.add(name)
  }
  const first = contexts[0]!.values
  for (const name of first.keys()) {
    const paint = name.match(/^(.*-bg)-(?:image|size|position|repeat|paint-opacity|paint-color)$/)
    if (paint && roots.has(paint[1]!)) roots.add(name)
  }
  const deps = new Set(roots)
  for (const name of deps) {
    for (const { values } of contexts) {
      const expression = values.get(name)
      if (expression === undefined) throw Error('Missing composition paint source ' + name)
      for (const ref of references(expression)) deps.add(ref)
    }
  }
  // The existing CSS scope logic follows invariant aliases of varying inputs.
  const inputs = new Map([...deps].map(name => [name, first.get(name)!]))
  const changed = new Map([...inputs].filter(([name, value]) => contexts.some(row => row.values.get(name) !== value)))
  const aliases = scopeDeclarations(inputs, changed, [...roots, ...changed.keys()])
  const projected = new Map([...roots, ...aliases.keys()].map(name => [name, compositionVariable(prefix, name, 'inverse')]))
  for (const { context, values } of contexts) {
    const partner = pairs.get(context)
    const source = partner && sources.get(partner)
    if (partner && !source) throw Error('Missing paired appearance ' + partner + ' for ' + context)
    for (const [name, target] of projected) {
      if (values.has(target)) throw Error('Composition paint collision ' + target)
      // A custom appearance has no implicit partner. Do not leak an outer pair.
      const expression = source ? source.get(name)! : 'initial'
      values.set(target, expression.replace(/var\(\s*(--[\w-]+)/g, (_, ref: string) => 'var(' + (projected.get(ref) ?? ref)))
    }
  }
  return projected.values()
}
