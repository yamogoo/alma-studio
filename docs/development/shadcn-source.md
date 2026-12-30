# Archived React UIKit source review

Development of this integration has been cancelled. The following notes describe a historical capture. The former packages/shadcn directory was removed. The commands below refer to the archived source revision.

The workspace keeps the React reference under `integrations/shadcn`. It is independent of the Vue package and the compiler. `base-nova.json` contains the official registry responses, the generated Vite source tree, configuration, dependency lock and MIT license. It is an offline source baseline. Keep its default theme, examples and development tools out of the product build.

The [shadcn CLI](https://ui.shadcn.com/docs/cli) is pinned at 4.24.1. Use a fresh [Vite project](https://ui.shadcn.com/docs/installation/vite) with React, TypeScript, Tailwind and the `@/*` alias. For a new capture, install the exact CLI locally with lifecycle scripts disabled. Inspect the dry run in this isolated directory before applying changes.

```sh
pnpm exec shadcn init --base base --template vite --preset nova --yes --no-monorepo
pnpm exec shadcn search @shadcn --limit 5000 --json
pnpm exec shadcn add --all --dry-run
pnpm exec shadcn add button --diff
pnpm exec shadcn add --all --yes
pnpm exec shadcn add sonner --dry-run
pnpm exec shadcn add sonner --yes
```

Nova resolves to `base-nova`. The catalog has 65 UI records. The CLI installs 63 through `--all`. Sonner has its own source. Form returns metadata without files. Keep this gap explicit. The included Dialog and Select use Base UI 1.10.0. Native Select uses native markup. Command uses cmdk 1.1.1, which brings a transitive Radix dependency. Its dialog composition uses the local Base UI Dialog. Keep a check on what the final app actually ships.

Run these commands from the workspace root. Choose a new output directory. Restoring files requires no network. Installing the exact lock offline requires a populated pnpm store.

```sh
node --test integrations/shadcn/catalog.test.mjs
node integrations/shadcn/catalog.mjs /tmp/alma-ui-review
pnpm --dir /tmp/alma-ui-review install --offline --frozen-lockfile --ignore-scripts
node integrations/shadcn/check.mjs /tmp/alma-ui-review
```

Only the final command contacts the official registry. It compares all UI entries, hooks and utilities by content in a new staging folder. It records the previous successful check and leaves the saved baseline unchanged on failure. Review the actual imports and source before executing any candidate. For a reviewed stage, use `capture(stage, inventory, items)` with the parsed registry search and view responses. Run `node integrations/shadcn/review.mjs <candidate.json>` to inspect the generated differences. The review function also accepts local adapted sources keyed by upstream path. Its conservative conflict report requires human review. Neither command installs a candidate into a product.

## Standalone token delivery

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

The CSS above includes the theme and density scopes. Load it once before the kit stylesheet. A two-file Web export can instead load `tokens.css` followed by `themes.css`. The React package supplies only the composition aliases its compiled recipes and structural CSS use. Rebuild those aliases with the recipes when a project changes its mappings.

Build the generators and compiler, then run `node scripts/verify-token-consumer.mjs` with a populated pnpm cache. It packs local dependencies, installs them offline outside the workspace and checks the public types and generated TypeScript in strict bundler mode. The script prints the temporary path containing the dependency graph and exports. The compiler remains a build tool. The frontend only needs its chosen output files.

### Transfer tokens to a new project

Use the versioned `core.tokens` file to carry token definitions and typed values between independent projects. The receiving project chooses its own UIKit and Platform settings. A new component library starts with no field mappings. The transfer excludes the source project ID, history, ProductDS, glyph assets and component recipes.

```ts
import { exportCoreTokens, stageCoreTokens } from '@alma-tokens/compiler/tokens'

const file = exportCoreTokens(project)
const proposal = stageCoreTokens(file, { platformEnabled: true })
```

Review `proposal.count` and `proposal.config` before creating a project. Discarding the proposal cancels the import. The compiler remaps document-local variable, collection and mode IDs together with alias references. It checks the resulting tokens against the source values and reports unsupported fields or unavailable dependencies before persistence. Store the resulting configuration only in a fresh project. Keep the original project for recovery.

## Paired Button reference

The private workspace package `@alma-tokens/shadcn` ships compiled React modules, declarations and component CSS. React and React DOM 19 are peers. Build the compiler first, then run the checks from the workspace root.

```sh
pnpm --filter @alma-tokens/shadcn build
pnpm --dir packages/alma-ui exec node tests/buttonPair.browser.mjs
```

Load the project's `tokens.css` and `themes.css`, then import `@alma-tokens/shadcn/styles.css` for the default recipes. The Vue standalone profile, if used, must load before project tokens. Use the same compiler configuration and prefix for the tokens and recipes. The default package uses `alma`. Compiled CSS includes scoped structural utilities and the Web recipe. Consumers need no Tailwind compiler or global reset.

The [Button fixture](../../integrations/shadcn/fixtures/button.json) describes the shared states, geometry owner and composition expectations. The pinned Button uses Base UI for native activation, disabled behavior and composition through `render`. Alma adds the surface facets, explicit state simulation, toggle semantics and leading and trailing slots. Pass `pressed` for a controlled toggle. Pass an accessible name when there is no visible label. Omitted React facets use the compiled recipe defaults. When comparing with the standalone Vue profile, supply project defaults explicitly because the profile has its own defaults. The provider checks the active intents of the project. Displaying Focused uses the Selected channels and the accessibility ring.

## Paired Input reference

Run `pnpm --dir packages/alma-ui exec node tests/inputPair.browser.mjs` after building the React package. The [Input fixture](../../integrations/shadcn/fixtures/input.json) exercises the pinned Base UI Input and the Vue Ark field with native text inputs. Labels, names, focus, refs and form properties belong to the native field. The surface carries geometry, intent, treatment and validation. React uses `value` with `onValueChange` or `defaultValue`. Vue uses `v-model` or `default-value`.

The InputSurface recipe supplies the disabled channels. Standalone Vue keeps its profile opacity. The invalid state sets `aria-invalid` and uses the error feedback border. Warning, success and information leave the input valid. Pressed feedback uses the default feedback border. Disabled fields use the disabled surface. Override the relevant semantic variable at the field boundary to isolate a local change. Remove the declaration to inherit the current parent value.

## Paired Select reference

Run `pnpm --dir packages/alma-ui exec node tests/selectPair.browser.mjs` after building the React package. The [Select fixture](../../integrations/shadcn/fixtures/select.json) covers a single selection with controlled and initial values, keyboard navigation and a disabled trigger. React uses the Base UI compound primitives, including item text, indicator, group, separator and scroll controls. Vue uses Ark Select and its native form bridge. `defaultValue` initializes the selection once. An explicit `modelValue` takes precedence in Vue, including an empty string. The update event still carries a string.

Keep the trigger and portal in the same theme boundary. The React adapter locates the nearest Alma scope on mount. Vue uses the existing scoped teleport target. Both attach the Select recipe to the portaled content. For live direction changes, set the DOM direction and use Base UI DirectionProvider or Vue Direction with the matching locale. Base UI allows keyboard focus on a disabled option for announcement. Ark skips the option. Neither commits it. Escape closes without changing the value and restores trigger focus.

## Nested Dialog and Select

Run `pnpm --dir packages/alma-ui exec node tests/dialogPair.browser.mjs` after building the React package. The [Dialog fixture](../../integrations/shadcn/fixtures/dialog.json) opens a Select inside a controlled or uncontrolled dialog. Compose a single trigger with the Base UI `render` prop or the Vue trigger slot. Provide a title and an accessible name for the close action. Both adapters use the shared [Dialog recipe](https://github.com/yamogoo/alma-tokens/blob/bacebdf018b1be022e0b40f47009927f37345238eaa52971ae701e4242e217e9/packages/tokens/scss/recipes/dialog.scss) for project scopes. Standalone Vue and edge sheets keep their existing presentation.

The dialog content is a local portal target. Escape dismisses the active Select before the dialog. Focus returns to the Select and then to the original trigger. The browser test checks that each option can receive pointer input, selection fires once and disposal removes the overlay tree.

For independent verification, pack the React workspace package with `pnpm pack`, install the archive with React and React DOM 19 in a clean directory, and copy `select.fixture.tsx` and `dialog.fixture.tsx` from `packages/shadcn/tests` there. Set `ALMA_KIT_CONSUMER` to that absolute directory and run both browser scripts. They resolve the React imports and stylesheet from the installed package, inspect included modules and compare the results with the Vue fixture.
