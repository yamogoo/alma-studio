/** Use the browser's URL parsing rules, including stripping scheme whitespace. */
export function safeLinkHref(href: string | undefined): string | undefined {
  if (href === undefined) return undefined
  try {
    const { protocol } = new URL(href, 'https://alma.invalid/')
    if (protocol === 'javascript:' || protocol === 'vbscript:' || protocol === 'data:') return undefined
    return href
  } catch {
    return undefined
  }
}

/** Explicit opener isolation also covers browsers without implicit noopener. */
export function safeLinkRel(target: unknown, rel: unknown): string | undefined {
  const value = typeof rel === 'string' ? rel : undefined
  if (typeof target !== 'string' || target.toLowerCase() !== '_blank') return value
  const tokens = (value ?? '').split(/\s+/).filter(token => token && token.toLowerCase() !== 'opener')
  if (!tokens.some(token => token.toLowerCase() === 'noopener')) tokens.push('noopener')
  return tokens.join(' ')
}
