/** Reusable paints are independent of the semantic background color and backdrop blur. */
export const assetKinds = ['images', 'patterns', 'brandShapes'] as const
export type AssetKind = typeof assetKinds[number]
export interface ImageAsset { name: string; kind: AssetKind; src: string }
export interface GradientStop { color: string; position: number; opacity: number }
export interface GradientLayer {
  type: 'linear' | 'radial' | 'conic'
  angle: number
  x: number
  y: number
  stops: GradientStop[]
}
export interface ThemeGradient { name: string; layers: GradientLayer[] }
export interface PaintLibrary {
  gradients?: Record<string, ThemeGradient>
  assets?: Record<string, ImageAsset>
}

export const backgroundOwners = [
  'surface/solid', 'surface/subtle', 'surface/transparent',
  'canvas', 'page', 'view', 'sidebar', 'panel', 'card', 'modal', 'popover',
  'tooltip', 'message', 'thumbnail', 'overlay', 'track', 'thumb', 'indicator', 'highlight', 'scrollbar',
] as const
export type BackgroundOwner = typeof backgroundOwners[number]
export type BackgroundTarget = BackgroundOwner | `${'button' | 'input'}/${'solid' | 'subtle' | 'transparent'}`
export interface BackgroundLayers { gradient?: string; image?: string }
export type BackgroundBindings = Partial<Record<BackgroundTarget, BackgroundLayers>>
export interface BackgroundCollection extends PaintLibrary { appearances: Record<string, BackgroundBindings> }

const percent = (n: number) => Number.isFinite(n) && n >= 0 && n <= 100
export function gradientCss(gradient: ThemeGradient) {
  if (!Array.isArray(gradient.layers) || !gradient.layers.length) throw Error('A gradient needs at least one layer.')
  return gradient.layers.map(layer => {
    const { type, angle, x, y, stops } = layer
    if (!['linear', 'radial', 'conic'].includes(type) || !Number.isFinite(angle) || !percent(x) || !percent(y))
      throw Error('Invalid gradient geometry.')
    if (!Array.isArray(stops) || stops.length < 2) throw Error('A layer needs at least two color stops.')
    const position = `at ${x}% ${y}%`
    const direction = type === 'linear' ? `${angle}deg` : type === 'radial' ? `ellipse ${position}` : `from ${angle}deg ${position}`
    const colors = stops.map(({ color, opacity, position }, i) => {
      if (typeof color !== 'string' || !/^#[\da-f]{6}$/i.test(color) || !percent(opacity) ||
          !percent(position) || (i && position < stops[i - 1]!.position)) throw Error('Invalid gradient color stop.')
      const alpha = opacity === 100 ? '' : Math.round(opacity * 255 / 100).toString(16).padStart(2, '0')
      return `${color}${alpha} ${position}%`
    })
    return `${type}-gradient(${direction}, ${colors.join(', ')})`
  }).join(', ')
}

export function assetCss(asset: ImageAsset) {
  if (!assetKinds.includes(asset.kind) || typeof asset.src !== 'string' ||
      !/^data:image\/(?:png|jpeg|gif|webp|avif|svg\+xml);base64,[a-zA-Z0-9+/]+={0,2}$/.test(asset.src))
    throw Error('Expected an embedded PNG, JPEG, GIF, WebP, AVIF or SVG image.')
  return `url("${asset.src}")`
}

export function parentSurface(target: BackgroundTarget): BackgroundOwner | undefined {
  if (target.startsWith('button/') || target.startsWith('input/')) return `surface/${target.split('/')[1]}` as BackgroundOwner
}

export function effectiveLayers(bindings: BackgroundBindings, target: BackgroundTarget) {
  const parent = parentSurface(target)
  return { ...(parent && bindings[parent]), ...bindings[target] }
}

export function checkBackgrounds(library: PaintLibrary, bindings: BackgroundBindings) {
  for (const [target, layers] of Object.entries(bindings)) {
    const parent = parentSurface(target as BackgroundTarget)
    if (!backgroundOwners.includes((parent ?? target) as BackgroundOwner) || target.split('/').length > 2 ||
        !layers || typeof layers !== 'object' || Array.isArray(layers)) throw Error('Invalid background target ' + target)
    for (const [channel, id] of Object.entries(layers)) {
      const entries = channel === 'gradient' ? library.gradients : channel === 'image' ? library.assets : undefined
      if (parent && id === 'none' && (channel === 'gradient' || channel === 'image')) continue
      if (typeof id !== 'string' || !entries || !Object.hasOwn(entries, id)) throw Error(`Unknown ${channel} reference ${id} for ${target}.`)
    }
  }
}

export function libraryDeclarations(library: PaintLibrary, prefix: string) {
  const result = new Map<string, string>()
  function put(kind: string, id: string, name: string, css: string) {
    if (!/^[a-z][a-z0-9-]*$/.test(id) || ['constructor','prototype','none','inherit'].includes(id) ||
        typeof name !== 'string' || !name.trim()) throw Error('Invalid ' + kind + ' identity ' + id)
    result.set(`--${prefix}-${kind}-${id}`, css)
  }
  for (const [id, gradient] of Object.entries(library.gradients ?? {})) put('gradient', id, gradient.name, gradientCss(gradient))
  for (const [id, asset] of Object.entries(library.assets ?? {})) put('asset', id, asset.name, assetCss(asset))
  return result
}

/** Use the same ordered lists in inline previews and CSS. Each gradient layer needs a size/repeat entry. */
export function backgroundStyle(library: PaintLibrary, layers: BackgroundLayers, prefix?: string) {
  const images: string[] = [], sizes: string[] = [], repeats: string[] = []
  if (layers.gradient && layers.gradient !== 'none') {
    const gradient = library.gradients?.[layers.gradient]
    if (!gradient) throw Error('Missing gradient ' + layers.gradient)
    images.push(prefix ? `var(--${prefix}-gradient-${layers.gradient})` : gradientCss(gradient))
    for (const _ of gradient.layers) { sizes.push('cover'); repeats.push('no-repeat') }
  }
  if (layers.image && layers.image !== 'none') {
    const asset = library.assets?.[layers.image]
    if (!asset) throw Error('Missing asset ' + layers.image)
    images.push(prefix ? `var(--${prefix}-asset-${layers.image})` : assetCss(asset))
    sizes.push(asset.kind === 'patterns' ? 'auto' : asset.kind === 'brandShapes' ? 'contain' : 'cover')
    repeats.push(asset.kind === 'patterns' ? 'repeat' : 'no-repeat')
  }
  return { backgroundImage: images.join(', ') || 'none', backgroundSize: sizes.join(', ') || 'auto',
    backgroundRepeat: repeats.join(', ') || 'no-repeat', backgroundPosition: 'center' }
}

export function backgroundCssName(target: BackgroundTarget, prefix: string) {
  return `--${prefix}-effect-background-${target.replace('/', '-treatment-')}`
}

/** Reset bindings at appearance boundaries so a nested dark theme cannot inherit a light image. */
export function backgroundDeclarations(library: PaintLibrary, bindings: BackgroundBindings, targets: Iterable<BackgroundTarget>, prefix: string) {
  checkBackgrounds(library, bindings)
  const result = new Map<string, string>()
  for (const target of targets) {
    const name = backgroundCssName(target, prefix)
    const style = backgroundStyle(library, effectiveLayers(bindings, target), prefix)
    result.set(name + '-image', style.backgroundImage)
    result.set(name + '-size', style.backgroundSize)
    result.set(name + '-repeat', style.backgroundRepeat)
  }
  return result
}
