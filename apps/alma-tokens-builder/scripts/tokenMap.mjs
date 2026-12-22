// Run from any directory with Node 22+. Reuse the same TypeScript sources as buildSystem.
import { build } from 'esbuild'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { readProfile } from '../../../packages/tokens/scripts/runtimeProfile.mjs'
import { entryAt, styleRefs } from './tokenMapGraph.mjs'

const app = fileURLToPath(new URL('../', import.meta.url))
const output = new URL('../../../reports/token-map/', import.meta.url)
const bundle = await build({
  stdin: { resolveDir: app, contents: `
    export { defaultConfig, systemPresets } from './src/theme/editor/domain'
    export { normalizeEditorConfig } from './src/theme/editor/normalizeConfig'
    export { preset } from './src/theme/editor/engine/project'
    export { CONCRETE_COMPONENTS } from './src/theme/editor/tokenArchitecture'
    export { readRegistry } from './src/theme/editor/dtcg/registry'
    export { resolveNames } from './src/theme/editor/dtcg/naming'
    export { cssName } from './src/theme/editor/dtcg/css'
    export { projectedRecipes } from './src/theme/editor/dtcg/recipes'
    export { gradientLayers } from '@alma-tokens/tokens/backgrounds'
    export { dsPrefix } from '@alma-tokens/tokens/prefix'
    export { references } from '@alma-tokens/core-tokens/css-scopes'
  ` }, bundle: true, platform: 'node', format: 'esm', write: false,
})
const api = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
const options = {prefix: api.dsPrefix}
const unique = items => [...new Set(items)]
const mapValues = (object, fn) => Object.fromEntries(Object.entries(object).map(([key, value]) => [key, fn(value, key)]))

function aliases(value, refs) {
  if (!value || typeof value !== 'object') return
  if (value.alias) refs.add(value.alias)
  else for (const part of Object.values(value)) aliases(part, refs)
}

function entry(value, composition) {
  const refs = new Set()
  aliases(value, refs)
  if (composition) for (const id of [composition.colorRef, composition.opacityRef]) {
    if (id && !id.startsWith('#')) refs.add(id)
  }
  return { value, composition, refs: [...refs] }
}

function builder(config) {
  const r = api.readRegistry(config, 'oklch', {contrast: true})
  const names = api.resolveNames(r.tokens, options).byId
  const nodes = Object.create(null)
  for (const {metadata, type, value, variants, extensions} of r.tokens) {
    const id = metadata.id
    const publicPath = names.get(id)
    const source = extensions?.['org.alma.colorCompositions']
    const cases = variants && mapValues(variants, (values, axis) =>
      mapValues(values, (v, key) => entry(v, axis === 'appearance' ? source?.[key] : undefined)))
    nodes[id] = { ...metadata, type, publicPath, css: api.cssName(publicPath), base: entry(value, source?.[r.axes.appearance.default]), cases }
  }
  const recipes = api.projectedRecipes(r, options, r.tokens, false)
  const gradients = mapValues(r.backgrounds?.gradients ?? {}, gradient =>
    unique(api.gradientLayers(gradient).flatMap(layer => layer.stops.map(stop => 'colors/roles/' + stop.color))))
  const diagnostics = unique(r.diagnostics.map(d => JSON.stringify(d))).map(s => JSON.parse(s))
  return {core: r.coreVersion, schema: config.schemaVersion, profile: r.profile, axes: r.axes, nodes,
    recipes, overrides: r.recipeOverrides?.appearances ?? {}, gradients, diagnostics}
}

// Equivalent to auditRuntime.mjs, scoped to the standalone CSS file. Preserve the winning selector.
async function runtime() {
  const css = await readFile(new URL('../../../packages/tokens/css/alma.css', import.meta.url), 'utf8')
  const blocks = readProfile(css)
  const nodes = Object.create(null)
  const axes = mapValues({appearance: ['light','dark'], density: ['default','compact','comfortable'], viewport: ['desktop','mobile']},
    contexts => ({default: contexts[0], contexts}))
  for (const {appearance, density, viewport} of combinations(axes)) {
    const key = [appearance, density, viewport].join('/')
    for (const [selector, values] of blocks) {
      const rule = selector.replace(/^@media \(width < 840px\) /, '')
      if (rule.startsWith('@')) throw Error('Unsupported CSS scope ' + rule)
      if (rule !== selector && viewport !== 'mobile') continue
      const matches = rule.split(',').map(part => {
        if (part.trim() === ':root') return true
        const match = /^\[data-(theme|density)=["']?([\w-]+)["']?\]$/.exec(part.trim())
        if (!match) throw Error('Unknown selector ' + part)
        return (match[1] === 'theme' ? appearance : density) === match[2]
      })
      if (!matches.includes(true)) continue
      for (const [id,value] of values) {
        const family = id.slice(api.dsPrefix.length + 3).split('-')[0]
        const node = nodes[id] ??= {id, css:id, layer:'CSS', family, sourcePath:'packages/tokens/css/alma.css', cssCases:{}}
        node.cssCases[key] = {value, selector, refs:unique(api.references(value))}
      }
    }
  }
  if (Object.keys(nodes).length !== new Set([...blocks.values()].flatMap(block => [...block.keys()])).size) throw Error('CSS coverage')
  return {profile:{id:'Vue CSS'}, axes, nodes, recipes:[], overrides:{}, gradients:{}, diagnostics:[]}
}

function combinations(axes) {
  return Object.entries(axes).reduce((all, [key, axis]) =>
    all.flatMap(ctx => axis.contexts.map(value => ({...ctx, [key]:value}))), [{}])
}

function check(data) {
  const {nodes, axes, recipes, gradients, overrides} = data
  const ids = Object.keys(nodes)
  const contexts = combinations(axes)
  const edges = new Map(ids.map(id => [id,new Set()]))
  const expectId = id => {
    if (!Object.hasOwn(nodes,id)) throw Error('Missing token ' + id)
  }
  for (const ctx of contexts) {
    const visiting = new Set(), done = new Set()
    function visit(id) {
      if (done.has(id)) return
      if (visiting.has(id)) throw Error('Cycle ' + JSON.stringify(ctx) + ' ' + [...visiting,id].join(' → '))
      visiting.add(id)
      const item = entryAt(nodes[id],ctx)
      if (!item) throw Error('Missing value ' + id + ' ' + JSON.stringify(ctx))
      for (const target of item.refs) {
        expectId(target)
        edges.get(id).add(target)
        visit(target)
      }
      visiting.delete(id)
      done.add(id)
    }
    for (const id of ids) visit(id)
  }
  for (const recipe of recipes) {
    styleRefs(recipe.styles,expectId)
    Object.values(recipe.tokenRefs).flat().forEach(expectId)
  }
  styleRefs(overrides,expectId)
  Object.values(gradients).flat().forEach(expectId)
  return {tokens:ids.length, pairs:[...edges.values()].reduce((sum,set) => sum+set.size,0),
    contexts:contexts.length, recipes:recipes.length, partial:recipes.filter(r=>r.styles.partial).map(r=>r.id),
    warnings:data.diagnostics.filter(d=>d.severity==='warning').length, errors:data.diagnostics.filter(d=>d.severity==='error').length}
}

const profiles = []
async function add(id, title, data) {
  const stats = check(data)
  console.log(title, stats)
  const json = JSON.stringify({id, title, stats, ...data})
  await writeFile(new URL(id+'.json',output), json+'\n')
  profiles.push({id, title, stats, payload:gzipSync(json).toString('base64')})
}
await mkdir(output,{recursive:true})
await add('system','Web · buildSystem',builder(api.normalizeEditorConfig(api.defaultConfig())))
const expanded = api.normalizeEditorConfig(api.defaultConfig())
expanded.components.enabled = api.CONCRETE_COMPONENTS.map(c => c.id)
await add('contracts','Web · все компоненты',builder(expanded))
for (const {id,name} of api.systemPresets) await add(id,name,builder(api.preset({config:api.defaultConfig(),id})))
await add('vue','Vue · alma.css',await runtime())
const html = await readFile(new URL('tokenMap.html',import.meta.url),'utf8')
const client = await build({entryPoints:[app+'scripts/tokenMapClient.mjs'],bundle:true,platform:'browser',write:false})
await writeFile(new URL('index.html',output),html.replace('/* DATA */',()=>JSON.stringify(profiles).replaceAll('<','\\u003c'))
  .replace('/* CLIENT */',()=>client.outputFiles[0].text))
