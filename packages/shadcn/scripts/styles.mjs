import { writeFile } from 'node:fs/promises'
import { compile } from 'tailwindcss'
import { initialize, readRegistry, webFiles } from '@alma-tokens/compiler'

// No Preflight, global palette, or token declarations. Consumers supply their own
// tokens.css and themes.css. Project exports supply the matching recipe files.
const structural = await compile(`
  .alma-input {
    font-family: var(--alma-typography-body-md-fontfamily);
    font-size: var(--alma-typography-body-md-fontsize);
    line-height: var(--alma-typography-body-md-lineheight);
  }
  .alma-input > input { @apply box-border; padding-block: 0; }
  .alma-button { @apply shrink-0 whitespace-nowrap select-none; }
  .alma-button__icon { @apply shrink-0 pointer-events-none; }
`)
const files = webFiles(readRegistry(initialize({}).config), { prefix: 'alma' })
const recipes = ['button', 'input'].flatMap(id => {
  const recipe = files['components/' + id + '.css']
  if (!recipe) throw Error('Missing recipe for ' + id)
  return [recipe, files['overrides/' + id + '.css']]
})
await writeFile(new URL('../dist/styles.css', import.meta.url),
  [structural.build([]), ...recipes].join('\n'))
