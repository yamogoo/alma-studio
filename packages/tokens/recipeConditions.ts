import { recipeSnapshot } from '@alma-tokens/core-tokens/recipe-snapshot'
import { test } from '@alma-tokens/core-tokens/binding'
import type { RecipeRule, RecipeStyles, Selection } from './recipeStyles.ts'

// The serializable boolean subset of Condition. Enumerated facets stay in when.
export type RecipeCondition =
  | { equals: [string, boolean] }
  | { all: RecipeCondition[] }
  | { any: RecipeCondition[] }
  | { not: RecipeCondition }

export function recipeFlags(styles: RecipeStyles) {
  const keys = styles.statePriority.filter(key => key !== 'default')
  if (keys.includes('focused') && !keys.includes('focusVisible')) keys.push('focusVisible')
  if (styles.variants.validation && styles.variants.as) keys.push('readOnly')
  return keys
}

function inspect(condition: RecipeCondition, available: string[], keys: Set<string>) {
  if (!condition || typeof condition !== 'object' || Object.keys(condition).length !== 1)
    throw Error('Expected one recipe predicate')
  if ('equals' in condition) {
    const pair = condition.equals
    if (!Array.isArray(pair) || pair.length !== 2 || typeof pair[1] !== 'boolean' || !available.includes(pair[0]))
      throw Error('Unsupported recipe state or value ' + JSON.stringify(pair))
    keys.add(pair[0])
  } else if ('not' in condition) inspect(condition.not, available, keys)
  else {
    const terms = 'all' in condition ? condition.all : 'any' in condition ? condition.any : undefined
    if (!Array.isArray(terms) || !terms.length) throw Error('Expected non-empty all or any')
    terms.forEach(term => inspect(term, available, keys))
  }
}

export function matchesFacets(when: Selection, selection: Selection) {
  return Object.entries(when).every(([key, value]) => selection[key] === value)
}

type Exception = RecipeRule & { id: string; condition: RecipeCondition }
type Entry = { rule: Exception; matches: Set<number>; narrower: Set<Entry> }

// Examine only flags mentioned by exceptions. Do not materialize combinations
// of size, intent, treatment, density or other independent facets.
export function planExceptions(styles: RecipeStyles, rules = styles.compoundVariants) {
  const available = recipeFlags(styles)
  const ids = new Set<string>()
  const keys = new Set<string>()
  const entries: Entry[] = []
  for (const rule of rules) {
    if (rule.condition === undefined && rule.id === undefined) continue
    if (typeof rule.id !== 'string' || !rule.id.trim() || ids.has(rule.id) || !rule.condition)
      throw Error('Missing or duplicate recipe exception ID or predicate ' + rule.id)
    ids.add(rule.id)
    if (!Object.values(rule.set).some(slots => Object.keys(slots).length))
      throw Error('Empty recipe exception ' + rule.id)
    for (const [axis, choice] of Object.entries(rule.when)) {
      const domain = axis === 'size' ? styles.size : styles.variants[axis]
      if (!domain || typeof choice !== 'string' || !Object.hasOwn(domain, choice))
        throw Error('Unsupported recipe facet ' + axis + '.' + choice + ' in ' + rule.id)
    }
    inspect(rule.condition, available, keys)
    entries.push({ rule: rule as Exception, matches: new Set(), narrower: new Set() })
  }
  const snapshots: Set<string>[] = []
  const flags = [...keys].sort()
  for (let mask = 0; entries.length && mask < 2 ** flags.length; mask++) {
    const snapshot = recipeSnapshot(undefined, flags.filter((_, i) => mask & (2 ** i)))
    if (flags.some((key, i) => snapshot.has(key) !== Boolean(mask & (2 ** i)))) continue
    for (const entry of entries)
      if (test(entry.rule.condition, key => snapshot.has(key))) entry.matches.add(snapshots.length)
    snapshots.push(snapshot)
  }
  function implies(a: Entry, b: Entry) {
    return matchesFacets(b.rule.when, a.rule.when) && [...a.matches].every(i => b.matches.has(i))
  }
  for (const a of entries) {
    if (!a.matches.size) throw Error('Impossible recipe condition ' + a.rule.id)
    for (const b of entries) if (implies(b, a) && !implies(a, b)) a.narrower.add(b)
  }
  // Strict inclusion is transitive. Broader rules have more descendants.
  // Stable IDs order only independent or equivalent writes.
  entries.sort((a,b) => b.narrower.size - a.narrower.size || (a.rule.id < b.rule.id ? -1 : a.rule.id > b.rule.id ? 1 : 0))
  const targets = new Map<string, Map<Entry,string>>()
  for (const entry of entries) for (const [slot, values] of Object.entries(entry.rule.set))
    for (const [property,value] of Object.entries(values)) {
      const path = slot + '.' + property
      const writes = targets.get(path) ?? new Map<Entry,string>()
      writes.set(entry, JSON.stringify(value))
      targets.set(path,writes)
    }
  for (const [path,writes] of targets) {
    const group = [...writes.keys()]
    for (const [index,a] of group.entries()) for (const b of group.slice(index+1)) {
      const facets = {...a.rule.when, ...b.rule.when}
      if (!matchesFacets(a.rule.when, facets)) continue
      for (const i of a.matches) {
        if (!b.matches.has(i)) continue
        if (a.rule.locked || b.rule.locked) throw Error('Locked property ' + path + ' in ' + a.rule.id + ' and ' + b.rule.id)
        if (a.narrower.has(b) || writes.get(a) === writes.get(b)) continue
        if (group.some(c => (a.narrower.has(c) || b.narrower.has(c)) &&
            c.matches.has(i) && matchesFacets(c.rule.when,facets))) continue
        const witness = {...facets, ...Object.fromEntries(flags.map(key => [key, snapshots[i].has(key)]))}
        throw Error('Conflicting rules ' + a.rule.id + ' and ' + b.rule.id + ' at ' + path +
          ' for ' + JSON.stringify(witness) + '. Add a more specific exception.')
      }
    }
  }
  return {ordered: entries.map(entry => entry.rule), snapshots}
}
