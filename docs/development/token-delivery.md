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
