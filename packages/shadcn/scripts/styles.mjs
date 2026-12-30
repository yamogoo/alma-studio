import { writeFile } from 'node:fs/promises'
import { compile } from 'tailwindcss'
import { initialize, readRegistry, webFiles } from '@alma-tokens/compiler'

// No Preflight, global palette, or token declarations. Consumers supply their own
// tokens.css and themes.css. Project exports supply the matching recipe files.
const structural = await compile(`
  .alma-button { @apply shrink-0 whitespace-nowrap select-none; }
  .alma-button__icon { @apply shrink-0 pointer-events-none; }
`)
const files = webFiles(readRegistry(initialize({}).config), { prefix: 'alma' })
const button = files['components/button.css']
if (!button) throw Error('Missing Button recipe')
await writeFile(new URL('../dist/styles.css', import.meta.url),
  [structural.build([]), button, files['overrides/button.css']].join('\n'))
