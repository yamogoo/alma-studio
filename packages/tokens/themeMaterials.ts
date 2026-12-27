import {procedure,procedureSchema,systemProcedures,type ProcedurePatch} from './themeProcedural.ts'
export { publicCssName as materialVariable } from '@alma-tokens/core-tokens/public-naming'
// Serializable surface contracts. The platform adapter owns capture and capabilities.
export const materialParts = { Surface: 'root', Popover: 'Content', Sidebar: 'root', Button: 'root' } as const
export type MaterialOwner = keyof typeof materialParts
export const materialOwners = Object.keys(materialParts) as MaterialOwner[]
export type MaterialKind = 'liquidGlass' | 'frostedGlass' | 'procedural'
export type MaterialMode = 'light' | 'dark'
export const materialRanges = {
  refraction: { min: 0, max: .5, unit: 'ratio' },
  dispersion: { min: 0, max: 1, unit: 'ratio' },
  frost: { min: 0, max: 1, unit: 'ratio' },
  blur: { min: 0, max: 64, unit: 'px' },
  saturation: { min: 0, max: 3, unit: '×' },
  tintOpacity: { min: 0, max: 1, unit: 'ratio' },
} as const
export type MaterialField = keyof typeof materialRanges
export const materialFields = Object.keys(materialRanges) as MaterialField[]
export type MaterialValues = {
  [F in MaterialField]: F extends 'blur' ? { value: number; unit: 'px' } : number
}
// Public MeshGradientParams, @paper-design/shaders 0.0.84. The four
// 0–1 intervals are recommended control spans, not provider limits.
export const paperMesh = {
  id: 'module://paperShaders/meshGradient', provider: 'paperShaders', shader: 'meshGradient',
  version: '0.0.84', license: 'Apache-2.0', source: 'https://github.com/paper-design/shaders',
  capabilities: ['WebGL2', 'animation', 'staticFrame'], fallback: 'none',
  parameters: {
    colors: { type: 'color[]', maxCount: 10 },
    distortion: { type: 'number', suggested: [0, 1] }, swirl: { type: 'number', suggested: [0, 1] },
    grainMixer: { type: 'number', min: 0, suggested: [0, 1] },
    grainOverlay: { type: 'number', min: 0, suggested: [0, 1] },
    speed: { type: 'number' }, scale: { type: 'number' },
  },
} as const
export interface MeshParameters {
  colors: string[]
  distortion: number
  swirl: number
  grainMixer: number
  grainOverlay: number
  speed: number
  scale: number
}
export const meshDefaults: MeshParameters = {
  colors: ['#462681','#EB6699','#F3CC99','#436CBB'], distortion: .4, swirl: .3,
  grainMixer: 0, grainOverlay: 0, speed: .4, scale: 1,
}
export type MaterialBindings = Partial<Record<`procedure.${string}`|'blur'|'tintOpacity'|`colors.${number}`,string>>
export interface MaterialPatch extends Partial<MaterialValues> {
  procedure?:ProcedurePatch
  mesh?: Partial<MeshParameters>
  bindings?: MaterialBindings
}
export interface MaterialPreset extends MaterialPatch {
  /** A single assignable asset, in paint order. Upper layers must sample their backdrop. */
  layers?: string[]
  provider?: typeof paperMesh.id
  unavailable?: boolean
  label?: string
  kind?: MaterialKind
  extends?: string
  fallback?: 'frostedGlass' | 'none'
}
export interface MaterialAssignment {
  material?: string
  overrides?: Partial<MaterialValues>
  locked?: Partial<Record<MaterialField | 'material', boolean>>
}
export interface MaterialConfig {
  materials?: Record<string, MaterialPreset>
  modes?: Partial<Record<MaterialMode, { materials?: Record<string, MaterialPatch> }>>
  materialRecipes?: Partial<Record<MaterialOwner, MaterialAssignment>>
  components?: Partial<Record<MaterialOwner, { defaults?: { material?: string } }>>
}
export const standardMaterials: Record<string, MaterialPreset> = {
  liquidGlass: { kind: 'liquidGlass', label: 'Liquid Glass' },
  frostedGlass: { kind: 'frostedGlass', label: 'Frosted Glass' },
  floatingChrome: { extends: 'liquidGlass', label: 'Floating chrome' },
}
const defaults: MaterialValues = {
  refraction: .16, dispersion: .15, frost: .1, blur: { value: 4, unit: 'px' }, saturation: 1.2, tintOpacity: .28,
}
export const materialContract = {
  version: 1, parts: materialParts, fields: materialRanges, kinds: ['liquidGlass', 'frostedGlass', 'procedural'],
  selection: 'Omission inherits. none restores the ordinary surface. Apply only to the designated part.',
  protection: 'Under the tint and theme frost, mix 56% neutral opposite the foreground lightness. Keep focus visible.',
  geometry: 'Use the actual rounded rectangle after sizing. Other shapes use fallback.',
  tint: 'Current semantic background alpha × tintOpacity over the optical layer. Keep border, focus, shadow and children separate.',
  fallback: 'Use CSS blur or equivalent for frostedGlass. Use a readable solid surface for none, unavailable blur, reduced transparency or forced colors.',
  inactive: 'Frosted Glass preserves refraction and dispersion without applying them.',
} as const
export function presets(config: MaterialConfig) {
  const entries: Record<string, MaterialPreset> = Object.create(null)
  Object.assign(entries, standardMaterials)
  for (const [id, preset] of Object.entries(config.materials ?? {})) entries[id] = { ...entries[id], ...preset }
  return entries
}
export function resolveMaterial(config: MaterialConfig, owner: MaterialOwner, mode: MaterialMode, local: MaterialAssignment = {}) {
  const recipe = config.materialRecipes?.[owner]
  const selected = recipe?.locked?.material ? undefined : local.material
  const id = selected ?? recipe?.material ?? config.components?.[owner]?.defaults?.material
  const ids = id === undefined ? undefined : config.materials?.[id]?.layers
  if (ids === undefined) return resolveLayer(config, owner, mode, local, id)
  if (!Array.isArray(ids) || ids.length < 2) throw Error('materials.'+id+': expected at least two layers')
  const layers = ids.map((key, index) => {
    if (typeof key !== 'string' || key === 'none' || config.materials?.[key]?.layers)
      throw Error('materials.'+id+': invalid or nested layer')
    const layer = resolveLayer(config, owner, mode, local, key)
    if (layer.kind === 'none' || (index > 0 && layer.kind !== 'frostedGlass'))
      throw Error('materials.'+id+': only Frosted Glass can sample the layers below it')
    return layer
  })
  return {...layers[layers.length-1], id, layers, unavailable: layers.some(layer=>layer.unavailable)}
}

function resolveLayer(config: MaterialConfig, owner: MaterialOwner, mode: MaterialMode, local: MaterialAssignment, id: string | undefined) {
  const recipe = config.materialRecipes?.[owner]
  const inherited = config.components?.[owner]?.defaults?.material
  const selected = recipe?.locked?.material ? undefined : local.material
  const source = selected !== undefined ? 'local' : recipe?.material !== undefined ? 'recipe' : inherited !== undefined ? 'theme' : 'standard'
  const part = materialParts[owner]
  if (id === undefined || id === 'none') return { id, part, source, kind: 'none' as const, values: undefined, procedure:undefined, mesh: undefined, bindings: undefined, unavailable: undefined, provider: undefined, origins: undefined, chain: undefined, inactive: undefined, fallback: undefined }
  const library = presets(config)
  const chain: string[] = []
  let cursor: string | undefined = id
  while (cursor !== undefined) {
    if (!Object.hasOwn(library, cursor) || chain.includes(cursor)) throw Error('materials.' + cursor + ': unknown or circular preset')
    if (library[cursor].layers) throw Error('materials.'+cursor+': composite cannot be a base')
    chain.unshift(cursor)
    cursor = library[cursor].extends
  }
  const values = { ...defaults, blur: { ...defaults.blur } }
  const origins = {} as Record<MaterialField, string>
  let kind: MaterialKind = 'liquidGlass'
  let fallback: MaterialPreset['fallback']
  let provider: MaterialPreset['provider']
  let unavailable = false
  let effect:ProcedurePatch|undefined
  let mesh: MeshParameters | undefined
  const bindings: MaterialBindings = {}
  function apply(fields: MaterialPatch | undefined, path: string, instance = false) {
    if(fields?.procedure){
      const p=fields.procedure
      effect={...effect,...p,values:{...effect?.values,...p.values}}
      for(const key of Object.keys(p.values??{}))delete bindings[`procedure.${key}`]
      if(p.colors)for(const key of Object.keys(bindings))if(key.startsWith('colors.'))delete bindings[key as keyof MaterialBindings]
    }
    if (fields?.mesh) mesh = { ...meshDefaults, ...mesh, ...fields.mesh }
    if (fields?.mesh?.colors) for (const key of Object.keys(bindings)) {
      if (key.startsWith('colors.')) delete bindings[key as keyof MaterialBindings]
    }
    for (const key of materialFields) {
      if (instance && recipe?.locked?.[key]) continue
      if (fields?.[key] !== undefined) {
        if (key === 'blur' || key === 'tintOpacity') delete bindings[key]
        Object.assign(values, { [key]: fields[key] })
        origins[key] = path + '.' + key
      }
    }
    Object.assign(bindings, fields?.bindings)
  }
  apply(values, 'Alma')
  for (const key of chain) {
    const preset = library[key]
    provider = preset.provider ?? provider
    unavailable ||= !!preset.unavailable
    kind = preset.kind ?? kind
    fallback = preset.fallback ?? fallback
    apply(preset, 'materials.' + key)
  }
  for (const key of chain) apply(config.modes?.[mode]?.materials?.[key], 'modes.' + mode + '.materials.' + key)
  apply(recipe?.overrides, 'materialRecipes.' + owner + '.overrides')
  apply(local.overrides, 'local.overrides', true)
  return { id, part, source, kind, chain, values, origins,
    ...(Object.keys(bindings).length > 0 && {bindings}),
    ...(kind === 'procedural' && {provider, ...effect?{procedure:procedure(effect)}:{mesh:mesh??meshDefaults}, unavailable}),
    inactive: kind === 'frostedGlass' ? ['refraction', 'dispersion'] : [],
    fallback: kind === 'frostedGlass' ? 'none' as const : fallback ?? (kind === 'procedural' ? 'none' as const : 'frostedGlass' as const) }
}

export function validateMaterials(config: MaterialConfig, root = 'surfaceMaterials') {
  function fail(path: string, reason: string): never { throw Error(root + path + ': ' + reason) }
  function keys(obj: unknown, path: string, allowed?: readonly string[]) {
    if (obj === undefined) return []
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) fail(path, 'expected object')
    const names = Object.keys(obj)
    for (const key of names) if (allowed && !allowed.includes(key)) fail(path + '.' + key, 'unknown field')
    return names
  }
  function fields(obj: MaterialPatch, path: string, extra: string[] = [], opticsOnly = false) {
    keys(obj, path, [...materialFields, ...extra, ...opticsOnly ? [] : ['bindings', 'mesh','procedure']])
    keys(obj.procedure,path+'.procedure',['algorithm','colors','playback','paused','gradient','values'])
    keys(obj.procedure?.values,path+'.procedure.values')
    for (const name of keys(obj.bindings, path + '.bindings')) {
      const ref = obj.bindings![name as keyof MaterialBindings]
      if (typeof ref !== 'string' || !/^[\w-]+(?:\.[\w-]+)+$/.test(ref) ||
          !(name === 'blur' ? ref.startsWith('effect.blur.') : name === 'tintOpacity' ? ref.startsWith('opacity.alpha.') :
            name.startsWith('procedure.') ? /^(opacity\.alpha|sizing\.|motion\.duration|effect\.blur)/.test(ref) :
            /^colors\.\d$/.test(name) && /^(color|theme)\./.test(ref))) fail(path+'.bindings.'+name,'incompatible token')
    }
    for (const key of keys(obj.mesh, path+'.mesh', Object.keys(paperMesh.parameters)) as (keyof MeshParameters)[]) {
      const value = obj.mesh![key]
      if (key === 'colors') {
        if (!Array.isArray(value) || !value.length || value.length > paperMesh.parameters.colors.maxCount ||
          value.some(c => typeof c !== 'string' || !/^#[\da-f]{6}([\da-f]{2})?$/i.test(c))) fail(path+'.mesh.colors','expected 1–10 hex colors')
      } else if (typeof value !== 'number' || !Number.isFinite(value) || (key.startsWith('grain') && value < 0))
        fail(path+'.mesh.'+key,'invalid shader parameter')
    }
    for (const key of materialFields) {
      if (obj[key] === undefined) continue
      const field = path + '.' + key
      if (key === 'blur') {
        keys(obj.blur, field, ['value', 'unit'])
        if (obj.blur?.unit !== 'px') fail(field + '.unit', 'expected px')
      }
      const value = key === 'blur' ? obj.blur?.value : obj[key]
      const { min, max } = materialRanges[key]
      if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max)
        fail(field + (key === 'blur' ? '.value' : ''), 'expected ' + min + '…' + max)
    }
  }
  keys(config, '', ['materials', 'modes', 'materialRecipes', 'components'])
  keys(config.components, '.components', materialOwners)
  for (const owner of materialOwners) {
    keys(config.components?.[owner], '.components.' + owner, ['defaults'])
    keys(config.components?.[owner]?.defaults, '.components.' + owner + '.defaults', ['material'])
  }
  for (const id of keys(config.materials, '.materials')) {
    const path = '.materials.' + id
    if (!Object.hasOwn(systemProcedures,id) && id !== paperMesh.id && !/^[a-zA-Z][\w-]*$/.test(id) || id in Object.prototype || id === 'none') fail(path, 'invalid ID')
    const p = config.materials![id]
    if (p?.layers !== undefined) {
      keys(p, path, ['label','layers'])
      if (!Array.isArray(p.layers) || Object.hasOwn(standardMaterials,id) || id===paperMesh.id || Object.hasOwn(systemProcedures,id) || (p.label !== undefined && typeof p.label !== 'string'))
        fail(path,'invalid composite')
      continue
    }
    fields(p, path, ['kind', 'extends', 'fallback', 'label', 'provider', 'unavailable'])
    if (p.provider !== undefined && p.provider !== paperMesh.id) fail(path+'.provider','unsupported shader')
    if (p.unavailable !== undefined && typeof p.unavailable !== 'boolean') fail(path,'invalid availability')
    if (p.label !== undefined && typeof p.label !== 'string') fail(path + '.label', 'expected string')
    if (p.kind !== undefined && !materialContract.kinds.includes(p.kind)) fail(path + '.kind', 'invalid kind')
    if (p.fallback !== undefined && !['none', 'frostedGlass'].includes(p.fallback)) fail(path + '.fallback', 'invalid fallback')
    if (!p.kind && p.extends === undefined && !Object.hasOwn(standardMaterials, id)) fail(path + '.kind', 'missing kind or base')
  }
  const all = presets(config)
  function reference(id: unknown, path: string) {
    if (typeof id !== 'string' || !Object.hasOwn(all, id)) fail(path, 'unknown preset ' + String(id))
  }
  for (const id of Object.keys(all)) {
    const seen = new Set<string>()
    let key = id
    while (all[key].extends !== undefined) {
      const next = all[key].extends!
      const path = '.materials.' + key + '.extends'
      reference(next, path)
      seen.add(key)
      if (seen.has(next)) fail(path, 'circular inheritance')
      key = next
    }
    const resolved = resolveMaterial({ materials: config.materials }, 'Surface', 'light', {material:id})
    if (all[id].layers) continue
    if(resolved.procedure)for(const mode of ['light','dark'] as const){
      const value=resolveMaterial({...config,materialRecipes:undefined},'Surface',mode,{material:id})
      const rules=procedureSchema(value.procedure!.algorithm)
      for(const [key,ref] of Object.entries(value.bindings??{})){
        if(key.startsWith('colors.')&&Number(key.slice(7))>=value.procedure!.colors.length)fail(id,'Missing palette index')
        if(!key.startsWith('procedure.')||!ref)continue
        const token=rules[key.slice(10)]?.token
        if(!(token==='dimension'?/^(sizing\.|effect\.blur\.)/.test(ref):token==='duration'?ref.startsWith('motion.duration.'):token==='opacity'&&ref.startsWith('opacity.alpha.')))fail(id,'Incompatible binding '+key)
      }
    }
    if (resolved.kind === 'procedural' && !resolved.provider&&!resolved.procedure) fail('.materials.'+id,'missing provider')
  }
  for (const mode of keys(config.modes, '.modes', ['light', 'dark']) as MaterialMode[]) {
    const patch = config.modes![mode]!
    const path = '.modes.' + mode
    keys(patch, path, ['materials'])
    for (const id of keys(patch.materials, path + '.materials')) {
      const field = path + '.materials.' + id
      reference(id, field)
      if (all[id].layers) fail(field,'edit the referenced layers')
      fields(patch.materials![id], field)
    }
  }
  keys(config.materialRecipes, '.materialRecipes', materialOwners)
  for (const owner of materialOwners) {
    const path = '.materialRecipes.' + owner
    const recipe = config.materialRecipes?.[owner]
    keys(recipe, path, ['material', 'overrides', 'locked'])
    if (recipe?.overrides !== undefined) fields(recipe.overrides, path + '.overrides', [], true)
    for (const key of keys(recipe?.locked, path + '.locked', ['material', ...materialFields]))
      if (typeof recipe!.locked![key as MaterialField] !== 'boolean') fail(path + '.locked.' + key, 'expected boolean')
    const theme = config.components?.[owner]?.defaults?.material
    if (theme !== undefined && theme !== 'none') reference(theme, '.components.' + owner + '.defaults.material')
    if (recipe?.material !== undefined && recipe.material !== 'none') reference(recipe.material, path + '.material')
  }
}
