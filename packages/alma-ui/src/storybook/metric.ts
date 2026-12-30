import { dsPrefix } from '@alma-tokens/tokens/prefix'

// Resolve calc(), min() and the active density independently of the tested element's geometry.
export function metric(element: Element, expression: string) {
  const probe = document.createElement('span')
  probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;padding:0;border:0'
  probe.style.width = expression.replaceAll('$', '--' + dsPrefix + '-sizing-')
  element.append(probe)
  const width = parseFloat(getComputedStyle(probe).width)
  probe.remove()
  if (!Number.isFinite(width) || width <= 0) throw Error('Unresolved metric ' + expression)
  return width
}
