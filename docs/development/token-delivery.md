# Standalone token delivery

Use the current project configuration as input. A project retains its creation-time UIKit choice. Keep the original file for editing and same-family updates. The export projection removes ProductDS, concrete mappings and recipe overrides while retaining archetypes, shared Geometry, authored aliases and InputSurface sources.

```ts
import {
  tokenRegistry, registryStylesheet, registryTypeScript,
  prepareRegistry, resolvePackage, type ThemeBuilderConfig,
} from '@alma-tokens/compiler/tokens'

export function exportTokens(project: ThemeBuilderConfig) {
  const options = { prefix: 'alma' }
  const registry = tokenRegistry(project)
  return {
    css: registryStylesheet(registry, options, 'css'),
    typescript: registryTypeScript(registry, options),
    dtcg: resolvePackage(prepareRegistry(registry, options)),
  }
}
```

The CSS above includes the theme and density scopes. Load it once before the kit stylesheet. A two-file Web export can instead load `tokens.css` followed by `themes.css`.

Build the generators and compiler, then run `node scripts/verify-token-consumer.mjs` with a populated pnpm cache. It packs local dependencies, installs them offline outside the workspace and checks the public types and generated TypeScript in strict bundler mode. The script prints the temporary path containing the dependency graph and exports. The compiler remains a build tool. The frontend only needs its chosen output files.

## Transfer tokens to a new project

Use the versioned `core.tokens` file to carry token definitions and typed values between independent projects. The receiving project chooses its own UIKit and Platform settings. A new component library starts with no field mappings. The transfer excludes the source project ID, history, ProductDS, glyph assets and component recipes.

```ts
import { exportCoreTokens, stageCoreTokens } from '@alma-tokens/compiler/tokens'

const file = exportCoreTokens(project)
const proposal = stageCoreTokens(file, { platformEnabled: true })
```

Review `proposal.count` and `proposal.config` before creating a project. Discarding the proposal cancels the import. The compiler remaps document-local variable, collection and mode IDs together with alias references. It checks the resulting tokens against the source values and reports unsupported fields or unavailable dependencies before persistence. Store the resulting configuration only in a fresh project. Keep the original project for recovery.

## Authoring from a blank document

Use `@alma-tokens/compiler/authoring` for manual layers, groups, typed tokens, calculations, local presets and export. The entry point contains the document validators, arithmetic and color operations. It loads no system preset, project registry, UIKit or scale provider. The full compiler uses the same resolver. A configured host can also supply registry sources to the full compiler.

```ts
import {
  blankProject, reviewTokens, acceptTokens, openTokenProject, exportAuthored,
} from '@alma-tokens/compiler/authoring'

const empty = blankProject()
const plan = reviewTokens(empty, [
  { action: 'layer', id: 'sizes', label: 'Measures' },
  { action: 'token', parent: 'sizes', path: 'measure.step',
    info: { id: 'step', layer: 'primitive', semanticType: 'dimension' },
    value: { value: 4, unit: 'px' } },
  { action: 'token', parent: 'sizes', path: 'measure.space',
    info: { id: 'space', layer: 'semantic', semanticType: 'dimension' },
    value: { op: 'alma.multiply', version: 1, args: [{ token: 'step' }, 3] } },
])
const project = acceptTokens(empty, plan)
const saved = JSON.stringify(project)
const reopened = openTokenProject(JSON.parse(saved))
const css = exportAuthored(reopened.authoredTokens, 'css').text
const dtcg = exportAuthored(reopened.authoredTokens, 'strict').text
```

The CSS property `--measure-space` resolves to `12px`. A formula addresses its source by stable ID. Moving a group or changing its label preserves the formula and public key. Use the path command to rename a public key explicitly.

Keep the saved project for editing. Strict DTCG is a portable projection. To export one context, pass `{mode: axisKey(optionIds)}` as the third argument to `exportAuthored`. To reuse the architecture with new local IDs, call `createTokenPreset(project, name)` and review it with `reviewTokenPreset(destination, preset)` before applying the plan to the unchanged destination.

### Generate a system from input parameters

Use the full compiler when the author chooses the built-in surface, typography and geometry algorithms. Start with an empty project. Any existing layers, axes or authored values must be preserved in their original project.

```ts
import { blankProject, reviewSystemInputs, type SystemInputs } from '@alma-tokens/compiler'

function prepare(parameters: SystemInputs) {
  const project = blankProject(false)
  const review = reviewSystemInputs(project, parameters)
  return { summary: review.summary, apply: () => review.apply(project) }
}
```

Version 1 accepts a platform with the Alma adapter, foundation calibration, typography, source colors, geometry and appearance parameters. See [the typed contract](../../packages/core/compiler/src/editor/engine/systemInputs.ts) and [a complete example](../../packages/core/compiler/tests/systemInputs.spec.ts). Geometry patches use a path such as `icon.md.size`, a foundation reference such as `sizing/2` and an optional density. Omit the density to set the starting value before generating compact and comfortable sizes. Explicit color inputs default to user ownership. Mark a state source as automatic to keep it responsive to later palette changes.

Show the summary before applying. Applying to a changed project is rejected. The result is a custom editable system. Save it as a version 2 configuration draft. The host selects the consumer projection from the fixed project identity using the optional third argument. The default projection excludes component consumers. Platform activation comes from the destination project.
