// Keep a dependency together with the value and context that introduced it.
// In particular, a union of Light and Dark can imply paths that never coexist.
export function entryAt(node, context) {
  if (node.cssCases) return node.cssCases[[context.appearance, context.density, context.viewport].join('/')]
  let result = node.base
  for (const axis of ['density', 'platform', 'viewport', 'appearance']) {
    if (node.cases?.[axis]) result = node.cases[axis][context[axis]]
  }
  return result
}

export function styleRefs(value, callback) {
  if (value === null || typeof value !== 'object') return
  if (typeof value.token === 'string') callback(value.token)
  else for (const part of Object.values(value)) styleRefs(part, callback)
}

export function defaults(profile) {
  return Object.fromEntries(Object.entries(profile.axes).map(([key, axis]) => [key, axis.default]))
}
