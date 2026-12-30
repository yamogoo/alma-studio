# Original colors and reference scales

An original color has its own ID. Its reference path is returned by `originalPath`. A generated step belongs to a scale and a native family. Use `scalePath` with the exact native key, including zero. A matching color value does not create a binding.

## Manual authoring

The `@alma-tokens/core-tokens/scales` entry point works with no installed providers. A host may explicitly select an empty provider list.

```ts
import {
  addOriginal, applyScale, defineConfig, originalPath, reviewScale, scalePath,
  type ColorLibrary,
} from '@alma-tokens/core-tokens/scales'

const host = defineConfig({ modules: { colorScaleProviders: [] } })
const colors: ColorLibrary = { sources: [] }
const grass = addOriginal(colors, 'Grass', '#BAD940')
const review = reviewScale(colors, {
  label: 'Garden', scope: '', manual: { 0: '#FFFFFF', leaf: '#375903' },
})
applyScale(colors, review)
const seed = originalPath(grass)
const leaf = scalePath(review.scale, 'manual/leaf')
```

Use the project's existing colors object for authoring. The empty scope is project-wide. An appearance ID selects an explicit local result. Configure each provider mode independently. To edit an existing result, pass its scale ID, review the changed values and supply the full consumer document to `applyScale`. Removal of referenced keys is blocked. Change the target binding explicitly before retrying.

## Optional generation

In a workspace with the Material adapter built, register the factory in host code.

```ts
import { material } from '@alma-tokens/scale-material'

const providers = defineConfig({ modules: { colorScaleProviders: [material()] } })
  .modules.colorScaleProviders
const plan = reviewScale(colors, {
  label: 'Spring', scope: '', provider: 'material', mode: 'light',
  inputs: { seed: grass.id }, parameters: { tones: [0, 10, 50, 90, 100] },
}, providers)
applyScale(colors, plan)
```

A Material tone ranges from 0 to 100. Classic palette step numbers have a separate mapping. Existing Classic sources retain their historical generator. Generating a new reference scale leaves that palette in place.

Use `changeOriginal` with the active provider list to refresh affected snapshots. `overrideStep` edits an individual value. Omitting its value restores the last generated result. The host can unregister an adapter and remove its import and dependency. Committed output remains available. Check `scaleStatus` for missing or incompatible adapters and stale inputs. Restoring a module does not change saved output. Review and apply regeneration explicitly, or use `makeManual` to retain the effective steps and detach their inputs.

Keep provider implementations in authoring tools. Deliver the compiler's resolved tokens to applications. Changing a source CSS variable at runtime does not regenerate scales.
