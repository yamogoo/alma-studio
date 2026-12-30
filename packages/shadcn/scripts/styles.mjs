import { writeFile } from 'node:fs/promises'
import { compile } from 'tailwindcss'
import { compile as sass } from 'sass'
import { fileURLToPath } from 'node:url'
import { initialize, readRegistry, webFiles, tokenRegistry, componentTokenStyles } from '@alma-tokens/compiler'

// No Preflight, global palette, or token declarations. Consumers supply their own
// tokens.css and themes.css. Project exports supply the matching recipe files.
const structural = await compile(`
  .alma-dialog { display: contents; }
  .alma-dialog__header { @apply flex flex-col; gap: inherit; }
  .alma-dialog__footer {
    @apply flex justify-end; gap: inherit;
    padding-block: var(--alma-sizing-composition-dialog-footer-inset-block);
    padding-inline: var(--alma-sizing-composition-dialog-footer-inset-inline);
  }
  .alma-dialog__close { align-self: flex-end; }
  .alma-select__positioner { --reference-width: var(--anchor-width); @apply isolate; }
  .alma-select__list, .alma-select__group { @apply flex flex-col; gap: inherit; }
  .alma-select__trigger, .alma-select__item { @apply box-border; }
  .alma-select__indicator, .alma-select__indicator > svg, .alma-select__scroll > svg {
    width: var(--alma-sizing-composition-icon-size);
    height: var(--alma-sizing-composition-icon-size);
  }
  .alma-select__scroll { @apply flex justify-center; }
  .alma-input {
    font-family: var(--alma-typography-body-md-fontfamily);
    font-size: var(--alma-typography-body-md-fontsize);
    line-height: var(--alma-typography-body-md-lineheight);
  }
  .alma-input > input { @apply box-border; padding-block: 0; }
  .alma-button { @apply shrink-0 whitespace-nowrap select-none; }
  .alma-button__icon { @apply shrink-0 pointer-events-none; }
`)
const dialog = sass(fileURLToPath(import.meta.resolve('@alma-tokens/tokens/scss/recipes/dialog.scss'))).css
const config = initialize({}).config
const registry = readRegistry(config)
const options = { prefix: 'alma' }
const files = webFiles(registry, options, {
  foundations: false, semantic: false, themes: false, recipes: false,
  components: true, overrides: true, selected: ['Button', 'Input', 'Select'], splitButton: false,
})
const recipes = ['button', 'input', 'select'].flatMap(id => {
  const recipe = files['components/' + id + '.css']
  if (!recipe) throw Error('Missing recipe for ' + id)
  return [recipe, files['overrides/' + id + '.css']]
})
const sheets = [structural.build([]), dialog, ...recipes].join('\n')
const aliases = componentTokenStyles(registry, tokenRegistry(config), options, sheets)
await writeFile(new URL('../dist/styles.css', import.meta.url), aliases + '\n' + sheets)
