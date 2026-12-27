import {CONTROL_SURFACE_ROOT, SURFACE_MODEL_ROOT, semanticAxes} from '../semanticPath'
import {intentDefinitions} from './intentPolicy'
import type {ThemeBuilderConfig} from './domain'
import {recipeDependencyIds} from './dtcg/recipes'
import type {Registry} from './dtcg/types'
import {dependencyIndex, traceDependencies} from './dtcg/tokenClosure'

const controlRoots = [CONTROL_SURFACE_ROOT, SURFACE_MODEL_ROOT,
  'theme/default/control/button/controlSurface', 'theme/default/control/input']

/** A source path has meaning only on its original pin. Never pass a projected
 * Neutral path back through the legacy lookup, or touch Card / Meta roles. */
export function reviewControlConsolidation(source: ThemeBuilderConfig, registry: Registry) {
  const theme = source.themes
  if (theme.revision?.version !== 46 || registry.coreVersion !== 46)
    throw Error('ControlSurface consolidation requires a Core 46 source and registry')
  const definitions = intentDefinitions(source, 'controlSurface')
  const action = definitions.find(row => row.name === 'action' && row.active)
  const retired = definitions.find(row => row.name === 'neutral')
  if (!action || !retired || action.id === retired.id || action.operation === 'add' || retired.operation === 'add')
    throw Error('Resolve the source Action and Neutral identities before migration')
  const paths = registry.tokens.map(row => row.metadata.id)
  const index = dependencyIndex(registry.tokens)
  if (!registry.componentRecipes) throw Error('ControlSurface review requires a complete recipe inventory')
  const dependencies = registry.componentRecipes.map(recipe => ({
    id:recipe.id,
    refs:recipeDependencyIds({...registry,componentRecipes:[recipe]}, {prefix:'alma'}, registry.tokens)
  }))
  function inventory(name: string) {
    const roots = paths.filter(id => id.startsWith(CONTROL_SURFACE_ROOT+'/intent/'+name+'/'))
    const impact = traceDependencies(new Set(roots), id => index.reverse.get(id) ?? [])
    const recipes = dependencies.filter(recipe => recipe.refs.some(id => impact.has(id)))
    const direct = new Set(roots)
    return {roots, dependents:[...impact].filter(id => !direct.has(id)), recipes:recipes.map(recipe => recipe.id)}
  }
  const keep = inventory(action.name)
  const remove = inventory(retired.name)
  if (!keep.roots.length || retired.active !== !!remove.roots.length)
    throw Error('ControlSurface registry does not match the source configuration')
  const conflicts = new Set<string>()
  const moves = new Map<string,string>()
  const reference = (path: string) => {
    if (!controlRoots.some(root => path.startsWith(root+'/intent/'))) return
    const {intent, prominence} = semanticAxes(path)
    if (prominence === 'medium') conflicts.add('Resolve Medium on the source pin: '+path)
    if (intent === retired.name) conflicts.add('Review retired Neutral binding: '+path)
    if (intent === action.name) moves.set(path, path.replace('/intent/action/', '/intent/neutral/'))
  }
  for (const id of [...keep.roots,...keep.dependents]) reference(id)
  // A historical Neutral can occupy every destination path. Keep its
  // consumers for review even when no local value has been authored yet.
  for (const recipe of remove.recipes) conflicts.add('Review retired Neutral consumer: '+recipe)
  for (const id of remove.dependents) conflicts.add('Review retired Neutral dependency: '+id)
  if (theme.revision.prominence?.enabled) conflicts.add('Review Low and High bindings before removing Prominence')
  const converted = new Set(theme.revision.convertedSlots)
  for (const row of [...theme.aliases,...theme.default?.bindings ?? [],...theme.componentOverrides ?? []]) {
    const preset = row.id.startsWith(SURFACE_MODEL_ROOT+'/') &&
      [row.lightOrigin,row.darkOrigin].every(origin => origin === 'preset' || origin === 'auto')
    const authored = row.lightOrigin === 'user' || row.darkOrigin === 'user'
    if (authored || (!preset && !converted.has(row.id))) reference(row.id)
    else if (semanticAxes(row.id).intent === action.name) reference(row.id)
    reference(row.light)
    reference(row.dark)
  }
  for (const [id,row] of Object.entries(theme.stateOverrides ?? {})) {
    if (semanticAxes(id).intent === action.name || [row.lightOrigin,row.darkOrigin].some(origin => origin !== 'auto' && origin !== 'preset')) reference(id)
    reference(row.light)
    reference(row.dark)
  }
  for (const layer of [theme.stateApplications,theme.default?.surfaceEffects,theme.transparency.overrides,
    theme.surfaceBases?.branches,theme.surfaceBases?.offsets,...Object.values(source.axes?.appearance ?? {})
      .flatMap(mode => [mode.colorOverrides,mode.backgroundSources])])
    for (const path of Object.keys(layer ?? {})) reference(path)
  for (const layer of Object.values(theme.revision.appearanceBindings ?? {})) {
    for (const [id,value] of Object.entries(layer)) {
      if (!converted.has(id) || semanticAxes(id).intent === action.name) reference(id)
      reference(value.colorRef)
    }
  }
  for (const mode of Object.values(source.axes?.appearance ?? {})) {
    for (const value of Object.values(mode.colorOverrides)) reference(value)
    for (const value of Object.values(mode.backgroundSources ?? {}))
      if (value.type === 'color') reference(value.ref)
  }
  for (const product of source.products)
    for (const row of product.tokens) {
      reference(row.light.ref)
      reference(row.dark.ref)
    }
  for (const [mode,recipes] of Object.entries(source.components.recipeOverrides?.appearances ?? {}))
    for (const [owner,rules] of Object.entries(recipes))
      for (const [i,rule] of rules.entries()) {
        if (owner === 'Button' || owner === 'Input') {
          const field = [mode,owner,i,'intent'].join('.')
          if (rule.when.intent === retired.name) conflicts.add('Review retired Neutral selector: '+field)
          if (rule.when.prominence) conflicts.add('Resolve Prominence selector: '+[mode,owner,i].join('.'))
        }
        for (const values of Object.values(rule.set))
          for (const value of Object.values(values))
            if (value && typeof value === 'object' && 'token' in value) reference(value.token)
      }
  for (const selection of Object.values(theme.revision.generation?.components ?? {}))
    if (selection.defaultIntent === retired.id || selection.supported?.includes(retired.id))
      conflicts.add('Review explicit Neutral selection: '+retired.id)
  if (retired.operation === 'override' || definitions.some(row => row.base === retired.id && row.active))
    conflicts.add('Resolve overrides or descendants of retired intent '+retired.id)
  return {
    sourceVersion:46 as const,
    successor:{id:action.id, roleRef:action.roleRef, name:'neutral' as const, ...keep},
    retired:{id:retired.id, ...remove}, moves, conflicts:[...conflicts],
  }
}
