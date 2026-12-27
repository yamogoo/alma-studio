import {expect,it} from 'vitest'
import {highlightCode} from './syntaxHighlighting'

it.each([
  ['sass', '.button\n  color: $accent'],
  ['scss', '.button { color: $accent; }'],
  ['markup', '<template><button /></template>'],
  ['css', '.button { color: var(--role); }'],
  ['typescript', 'const role: string = "action"'],
])('highlights %s source without dropping references', (language, source) => {
  const html=highlightCode(source,language)
  expect(html).toContain('class="token')
  expect(html?.replace(/<[^>]+>/g,'').replaceAll('&lt;','<').replaceAll('&gt;','>')).toBe(source)
})
