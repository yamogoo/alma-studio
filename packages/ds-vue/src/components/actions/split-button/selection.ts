import { getCurrentInstance, onBeforeUnmount, onMounted, onUpdated, ref } from 'vue'
import { dsPrefix } from '@alma-tokens/tokens/prefix'
import { splitSeparatorContrast } from '@alma-tokens/compiler/editor/separatorContrast'

type Tone = 'darker' | 'lighter'
type Paint = {r:number; g:number; b:number; a:number}

/** Sample only this pair. Project paint overrides the isolated recipe on each action. */
function readPair(group: HTMLElement, ctx: CanvasRenderingContext2D, route: (value: string) => string[][], authored?: Tone) {
  const divider = group.querySelector<HTMLElement>(':scope > [role=separator]')
  const actions = group.querySelectorAll<HTMLButtonElement>(':scope > button')
  if (!divider || actions.length !== 2) return
  if (actions[0].disabled && actions[1].disabled) return {status:'exempt'}
  const color = (value: string): Paint => {
    ctx.clearRect(0,0,1,1)
    ctx.fillStyle = value
    ctx.fillRect(0,0,1,1)
    const [r,g,b,a] = ctx.getImageData(0,0,1,1).data
    return {r:r/255,g:g/255,b:b/255,a:a/255}
  }
  const style = getComputedStyle(divider)
  const variable = (tone: Tone) => style.getPropertyValue('--'+dsPrefix+'-split-button-'+tone).trim()
  const darker = variable('darker'), lighter = variable('lighter')
  if (![darker,lighter].every(v => CSS.supports('color',v))) return
  function* outward(): Iterable<{name:Tone;ref:string;ink:Paint}> {
    const stops = style.getPropertyValue('--'+dsPrefix+'-split-button-stops').trim()
    if (!stops) return
    for (const [name,ref] of route(stops)) {
      if ((name !== 'lighter' && name !== 'darker') || !/^--[a-zA-Z0-9_-]+$/.test(ref)) continue
      const value = style.getPropertyValue(ref).trim()
      if (CSS.supports('color',value)) yield {name,ref,ink:color(value)}
    }
  }
  const [main,trigger] = [...actions].map(el => getComputedStyle(el))
  if ([main,trigger].some(s => s.backgroundImage !== 'none' || s.opacity !== '1')) return
  // Studio's transparency grid displays two tiles over the canvas. Unknown
  // images, blends or fractional layers cannot be certified by a solid check.
  const tiles: Paint[] = []
  for (let node: HTMLElement|null = group; node; node = node.parentElement) {
    const parent = getComputedStyle(node)
    if (parent.opacity !== '1' || parent.mixBlendMode !== 'normal') return
    if (parent.backgroundImage !== 'none') {
      if (!parent.backgroundImage.startsWith('repeating-conic-gradient(') || tiles.length) return
      const stops = parent.backgroundImage.match(/(?:rgba?|color|oklch|oklab)\([^)]+\)/g)
      if (!stops || new Set(stops).size !== 2) return
      tiles.push(...[...new Set(stops)].map(color))
    }
    const base = color(parent.backgroundColor)
    if (!base.a) continue
    if (base.a !== 1) return
    return splitSeparatorContrast({darker:color(darker),lighter:color(lighter)},
      [color(main.backgroundColor),color(trigger.backgroundColor)], [base], authored, tiles, outward)
  }
}

export function useSplitSeparator(tone: () => Tone) {
  const instance = getCurrentInstance()!
  const selected = ref<Tone>()
  const status = ref<string>()
  const paint = ref<string>()
  const failure = ref<string>()
  let refresh = () => {}
  let dispose = () => {}
  onMounted(() => {
    const group = instance.vnode.el as HTMLElement
    const view = group.ownerDocument.defaultView
    if (!view?.CanvasRenderingContext2D || !group.isConnected) return
    const ctx = group.ownerDocument.createElement('canvas').getContext('2d',{willReadFrequently:true})
    if (!ctx) return
    let lastRoute = ''
    let entries: string[][] = []
    const route = (value: string) => {
      if (value !== lastRoute) {
        lastRoute = value
        entries = value.split(',').map(stop => stop.trim().split(/\s+/))
      }
      return entries
    }
    let frame = 0
    refresh = () => {
      if (frame) return
      frame = view.requestAnimationFrame(() => {
        frame = 0
        const props = instance.vnode.props
        const authored = props?.separatorTone ?? props?.['separator-tone']
        const result = readPair(group,ctx,route,authored == null ? undefined : tone())
        selected.value = result && 'tone' in result ? result.tone : undefined
        paint.value = result && 'ref' in result && result.ref ? 'var('+result.ref+')' : undefined
        failure.value = result && 'failure' in result ? JSON.stringify(result.failure) : undefined
        status.value = result?.status ?? 'unchecked'
      })
    }
    const events = ['pointerover','pointerout','pointerdown','pointerup','focusin','focusout','transitionend','transitioncancel','keydown','keyup']
    for (const event of events) group.addEventListener(event,refresh)
    const observer = new MutationObserver(refresh)
    for (let node: HTMLElement|null = group; node; node = node.parentElement) {
      observer.observe(node,{attributes:true,attributeFilter:['data-theme','data-alma-palette','style','class']})
    }
    refresh()
    dispose = () => {
      observer.disconnect()
      view.cancelAnimationFrame(frame)
      for (const event of events) group.removeEventListener(event,refresh)
    }
  })
  onUpdated(() => refresh())
  onBeforeUnmount(() => dispose())
  return {selected,status,paint,failure}
}
