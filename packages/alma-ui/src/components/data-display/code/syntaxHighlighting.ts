import Prism from 'prismjs'
import 'prismjs/components/prism-c'
import 'prismjs/components/prism-cpp'
import 'prismjs/components/prism-jsx'
import 'prismjs/components/prism-typescript'
import 'prismjs/components/prism-tsx'
import 'prismjs/components/prism-json'
import 'prismjs/components/prism-less'
import 'prismjs/components/prism-scss'
import 'prismjs/components/prism-sass'
import 'prismjs/components/prism-kotlin'
import 'prismjs/components/prism-swift'
import 'prismjs/components/prism-bash'
import 'prismjs/components/prism-markdown'
import 'prismjs/components/prism-yaml'
import 'prismjs/components/prism-diff'

// CSS token references in API documentation include semantic facet placeholders.
Prism.languages['token-path'] = {
  parameter: /<[^<>]+>/,
  variable: /--[\w-]+/,
  punctuation: /[<>]/,
}

export function highlightCode(code: string, language: string): string | undefined {
  const name = language.trim().toLowerCase()
  if (Object.hasOwn(Prism.languages, name)) {
    const grammar = Prism.languages[name]
    if (grammar && typeof grammar === 'object') return Prism.highlight(code, grammar, name)
  }
}
