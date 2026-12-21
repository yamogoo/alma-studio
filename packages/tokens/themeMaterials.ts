// Serializable surface contracts. The platform adapter owns capture and capabilities.
export const materialParts = { Surface: 'root', Popover: 'Content', Sidebar: 'root', Button: 'root' } as const
export type MaterialOwner = keyof typeof materialParts
export const materialOwners = Object.keys(materialParts) as MaterialOwner[]
export type MaterialKind = 'liquidGlass' | 'frostedGlass'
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
export interface MaterialPreset extends Partial<MaterialValues> {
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
  modes?: Partial<Record<MaterialMode, { materials?: Record<string, Partial<MaterialValues>> }>>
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
  version: 1, parts: materialParts, fields: materialRanges, kinds: ['liquidGlass', 'frostedGlass'],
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
  const inherited = config.components?.[owner]?.defaults?.material
  const selected = recipe?.locked?.material ? undefined : local.material
  const id = selected ?? recipe?.material ?? inherited
  const source = selected !== undefined ? 'local' : recipe?.material !== undefined ? 'recipe' : inherited !== undefined ? 'theme' : 'standard'
  const part = materialParts[owner]
  if (id === undefined || id === 'none') return { id, part, source, kind: 'none' as const }
  const library = presets(config)
  const chain: string[] = []
  let cursor: string | undefined = id
  while (cursor !== undefined) {
    if (!Object.hasOwn(library, cursor) || chain.includes(cursor)) throw Error('materials.' + cursor + ': unknown or circular preset')
    chain.unshift(cursor)
    cursor = library[cursor].extends
  }
  const values = { ...defaults, blur: { ...defaults.blur } }
  const origins = {} as Record<MaterialField, string>
  let kind: MaterialKind = 'liquidGlass'
  let fallback: MaterialPreset['fallback']
  function apply(fields: Partial<MaterialValues> | undefined, path: string, instance = false) {
    for (const key of materialFields) {
      if (instance && recipe?.locked?.[key]) continue
      if (fields?.[key] !== undefined) {
        Object.assign(values, { [key]: fields[key] })
        origins[key] = path + '.' + key
      }
    }
  }
  apply(values, 'Alma')
  for (const key of chain) {
    const preset = library[key]
    kind = preset.kind ?? kind
    fallback = preset.fallback ?? fallback
    apply(preset, 'materials.' + key)
  }
  for (const key of chain) apply(config.modes?.[mode]?.materials?.[key], 'modes.' + mode + '.materials.' + key)
  apply(recipe?.overrides, 'materialRecipes.' + owner + '.overrides')
  apply(local.overrides, 'local.overrides', true)
  return { id, part, source, kind, chain, values, origins,
    inactive: kind === 'frostedGlass' ? ['refraction', 'dispersion'] : [],
    fallback: kind === 'frostedGlass' ? 'none' as const : fallback ?? 'frostedGlass' }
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
  function fields(obj: Partial<MaterialValues>, path: string, extra: string[] = []) {
    keys(obj, path, [...materialFields, ...extra])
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
    if (!/^[a-zA-Z][\w-]*$/.test(id) || id in Object.prototype || id === 'none') fail(path, 'invalid ID')
    const p = config.materials![id]
    fields(p, path, ['kind', 'extends', 'fallback', 'label'])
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
  }
  for (const mode of keys(config.modes, '.modes', ['light', 'dark']) as MaterialMode[]) {
    const patch = config.modes![mode]!
    const path = '.modes.' + mode
    keys(patch, path, ['materials'])
    for (const id of keys(patch.materials, path + '.materials')) {
      const field = path + '.materials.' + id
      reference(id, field)
      fields(patch.materials![id], field)
    }
  }
  keys(config.materialRecipes, '.materialRecipes', materialOwners)
  for (const owner of materialOwners) {
    const path = '.materialRecipes.' + owner
    const recipe = config.materialRecipes?.[owner]
    keys(recipe, path, ['material', 'overrides', 'locked'])
    if (recipe?.overrides !== undefined) fields(recipe.overrides, path + '.overrides')
    for (const key of keys(recipe?.locked, path + '.locked', ['material', ...materialFields]))
      if (typeof recipe!.locked![key as MaterialField] !== 'boolean') fail(path + '.locked.' + key, 'expected boolean')
    const theme = config.components?.[owner]?.defaults?.material
    if (theme !== undefined && theme !== 'none') reference(theme, '.components.' + owner + '.defaults.material')
    if (recipe?.material !== undefined && recipe.material !== 'none') reference(recipe.material, path + '.material')
  }
}
