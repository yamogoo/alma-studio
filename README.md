# Alma Tokens

A web editor for design tokens and a set of standalone token generators. Requires Node.js 22.18+ and pnpm 10.34.10.

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm build
pnpm test
pnpm typecheck
```

| Directory | Purpose |
| --- | --- |
| `apps/alma-tokens-builder` | Web editor, preview, IndexedDB project storage, import, and export |
| `apps/examples` | Standalone workbench examples composed with Alma archetypes and Vue recipes |
| `generators/colors` | Alma palettes generated in OKLCH by default and returned as HEX values |
| `generators/foundations` | Foundation sizes, spacing, radii, borders, elevation, and platform profiles |
| `generators/typography` | Type scales, presets, and per-style calibration |
| `generators/md3` | Material Design 3 colors, typography, shape, state, elevation, and motion, with adapters for DTCG, CSS, and the shared token model |
| `packages/core/tokens`, `packages/core/exporters` | Token model and web export to CSS, SCSS, Less, JSON, JavaScript, TypeScript, and Tailwind |
| `packages/ds-vue` | Alma design system for Vue and editor components |
| `packages/tokens` | Design system CSS profile and archived SCSS recipes |

## Examples

```sh
pnpm dev:examples    # http://127.0.0.1:5180
pnpm build:examples
```

The workbench demonstrates the two AlmaTokens Figma layouts. Open [the ignore-file example](http://127.0.0.1:5180/) or [the package-manifest example](http://127.0.0.1:5180/?example=package). Use Workspace to switch examples, find files, and run commands. Appearance and density are controlled through the workspace settings menu. Editor changes, chat responses, and terminal commands operate in a local demo workspace.

## Storybook

```sh
pnpm storybook        # http://127.0.0.1:6006
pnpm storybook:build  # packages/ds-vue/storybook-static
pnpm --filter @alma-tokens/ds-vue exec playwright install chromium
pnpm storybook:test   # Browser interaction tests in both themes
```

The catalog uses `packages/ds-vue`. Use Theme to switch between light and dark, Controls to edit props, Docs to read the API, and Accessibility to inspect audit results. Stories live next to their components under `packages/ds-vue/src/**/*.stories.ts`.

Components are grouped under `actions`, `data-display`, `feedback`, `forms`, `layout`, `motion`, `navigation`, `overlays`, `surfaces`, and `templates`. Contracts live in `src/contracts`. The Button API exposes independent `intent`, `treatment`, `prominence`, `size`, `radiusStrategy`, and state controls. Set selection with `pressed`. Hover and focus follow native browser behavior. Message, Text, Icon, Surface, and interactive controls expose a boolean `disabled` prop.

The **Templates** section includes `LoginForm` and `RegistrationForm`. The host application handles `@submit` and passes `pending`, `error`, or registration `success` to display the result. The `provider` and `footer` slots accept an external sign-in button and links to application documents.

ColorPicker supports HEX and RGB input, HLS and RGB surfaces, opacity, and horizontal layout. ColorInput shares the picker and preserves partial values during editing.

`Code` and `CodeBlock` use PrismJS for syntax highlighting with the shared code typography. In the editor, **Themes → More → Extensions** exposes the Code Colors palette for Light and Dark, including a live language preview. The runtime and exports use the `--alma-color-extension-code-syntax-*` token family.

Input and its aliases support `size="sm"`, `size="md"` (default), and `size="lg"`. The small variant uses a compact 30px height and 4px radius at standard density.

Import the static runtime profile from `@alma-tokens/tokens/css`. Project configuration and generator output are managed by the editor. Button and InteractiveCard facet values live with their contracts and styles in `packages/ds-vue`.

The shared Vue DS CSS namespace is configured by `$prefix` in `packages/tokens/scss/_prefix.scss`. Change the lowercase prefix and run `pnpm build:web` to regenerate the runtime CSS, the Vue `dsPrefix` export, and the application. The design system styles are available through `@alma-tokens/ds-vue/styles.scss` and `@alma-tokens/ds-vue/styles.css`. Consumer SCSS can import `@alma-tokens/tokens/scss/prefix` and interpolate `$prefix` using `#{$prefix}`.

The public runtime naming contract (naming schema 3.0.0) uses `--alma-color-palette-blue-500`, `--alma-color-role-accent-500`, `--alma-color-surface-accent-solid-high-default-bg`, `--alma-sizing-archetype-control-md-height`, and `--alma-typography-body-md-fontsize`. Appearance names place the channel last. Surface uses `--<prefix>-color-surface-<intent>-<treatment>-<prominence>-<state>-<channel>`, with `bg`, `fg` and `border` as its channels. ThemeBuilder's public CSS, SCSS, DTCG and TypeScript exports use this same terminology. CSS, SCSS and TypeScript exports include the selected default appearance and density along with explicit appearance, density and platform scopes.

### Runtime scopes

```html
<section data-theme="dark" data-density="compact">
  <section data-theme="light" data-density="comfortable">
    <button>Action</button>
  </section>
</section>
```

The Vue runtime defaults to Light and standard density. Explicit Light/Dark and default/compact/comfortable boundaries rebind their dependent aliases, including nested resets. Responsive typography uses the configured medium breakpoint and inherits through theme boundaries. An explicit density controls geometry independently. The ThemeBuilder export also provides Light contrast and Dark contrast appearance scopes, plus its declared platform contexts.

Set palette, color-role, opacity or semantic appearance overrides on an element with `data-theme`. For example, declare `--alma-color-modal-bg` on the Dark section to change its Dialog background through the inherited component contract. Set geometry foundation or archetype overrides on an element with `data-density`. Component-specific overrides can be set directly on an instance where the component consumes that contract. Arbitrary descendants without a scope can override a directly consumed property. Rebasing an inherited dependency chain requires an explicit scope.

Teleported overlays render within the nearest declared theme, density, platform or viewport boundary and inherit its variables. At document level the portal uses the body. Local portal boundaries should avoid clipping or transformed containers when overlays need viewport-level positioning. The Vue DS uses native CSS scope rules for authored component appearance overrides and relative CSS color expressions. Chromium is the browser exercised by the project CI.

The Vue profile is authored in `packages/tokens/scss/runtime/vueProfile.source.scss`. The build generates the scoped CSS and SCSS from that profile. Run `pnpm --filter @alma-tokens/ds-vue test:runtime` after installing Playwright Chromium to exercise real computed styles, scope resets and local overrides.

Generated audit reports can be stored locally in `reports/` and are ignored by Git. The runtime migration reference is tracked for the audit and browser test scripts.


The SCSS recipes in `packages/tokens/scss/recipes` use `base` for size-independent properties and `size.md` for single-size geometry. The recipe model validates their canonical axes. The recipe tests also compile the archived Vue and SCSS consumers when the local archive is available at `packages/.ds-vue-legacy`.

Use the public exports from `@alma-tokens/ds-vue` when migrating older components. Set `intent`, `treatment`, and `size` on Button, `color` on Text, and `v-model:open` on Dialog. Use Menu for commands and Select for choosing a value.

| Legacy component | Current component |
| --- | --- |
| `Divider` | `Separator` |
| `Modal`, `ModalHeader`, `ModalFooter` | `Dialog` with `title`, `description`, and a `footer` slot |
| `ControlGroupHeader` | `GroupHeader` |
| `NoticeSheetHeader` | `NotificationSheetHeader` |
| `Nottice`, `Progressbar`, `ColorSwaatch` | `Notice`, `ProgressBar`, `ColorSwatch` |
| `Message` for status text | `Text` with `color` or `Alert` |

Storybook includes composed examples under Actions, Data Display, Feedback, Layout, and Overlays. ProgressBar displays indeterminate progress when `value` is omitted. OpacityInput displays a percentage and uses a ratio from 0 to 1 in its `v-model`.

## Using generators in another project

```sh
pnpm build:generators
pnpm --dir generators/colors pack
pnpm verify:generators
```

Each package includes an ESM bundle and standalone TypeScript declarations in `dist/`. Install the packaged generators from their `.tgz` files and use them in Node.js. `pnpm verify:generators` packs all four generators and checks their imports and types in an isolated Node.js project.

```ts
import { createColorConfig, generateColors } from '@alma-tokens/colors';
import { createFoundationSystemConfig, generateFoundations } from '@alma-tokens/foundations';
import { createTypographyConfig, generateTypography } from '@alma-tokens/typography';

const colors = generateColors(createColorConfig());
const foundations = generateFoundations(createFoundationSystemConfig({ profile: 'web' }));
const typography = generateTypography(createTypographyConfig('alma'));
```

Generators return plain data and can run again with a different configuration. The editor exports static DTCG JSON with token types, values, and references. Resolved values and CSS are available as separate exports.

Alma's active CSS and SCSS runtime uses OKLCH palette values and relative OKLCH expressions for opacity aliases. The public CSS, SCSS, TypeScript and DTCG exporters serialize generated colors in OKLCH. Editable seeds and the token graph retain their sRGB HEX representation for reproducible generation and contrast calculations. Use `hexToOklchColor` or `hexToOklchCss` from `@alma-tokens/colors` for the same conversion in other consumers.

DTCG packages include `recipes/components.json` when the component layer is selected. It contains consumer recipe definitions, materialization settings, canonical token identities, and their public names. Recipes are included even when their optional concrete aliases are disabled. The resolved DTCG document stores the same metadata in `org.alma.component-recipes`. Token graph and editable system exports also include the recipes, and **Export → Component recipes** downloads the canonical recipe document separately.

**Export → Figma Variables** downloads a ZIP of native Figma mode JSON files, grouped by collection. Extract it and import the files for each collection in the listed order using the [Figma mode importer](https://help.figma.com/hc/en-us/articles/15343816063383-Modes-for-variables). The archive includes all generated token identities, appearance, density and platform modes, and component recipes. Colors use sRGB, opacity values use percentages, and compatible aliases use native Figma references. Composed colors retain their color and opacity source identities as metadata alongside the materialized alpha value.

Appearance exports contain Light, Dark, Light Contrast and Dark Contrast. The contrast contexts are regenerated from their corresponding source appearances and target WCAG AAA for declared contrast relationships, using the existing palette and opacity references wherever possible. The source appearance remains editable. The contrast report records passing, failing, unchecked and exempt relationships for each generated context.

## Material Design 3

```ts
import { generateMaterialTheme, exportMaterialJson, exportMaterialCss } from '@alma-tokens/md3';

const theme = generateMaterialTheme({ sourceColor: '#6750a4', variant: 'tonal-spot', contrastLevel: 0 });
const light = exportMaterialJson(theme, 'light');
const dark = exportMaterialJson(theme, 'dark');
const css = exportMaterialCss(theme);
```

In the editor, open **Export → Material Design 3**. JSON exports a separate DTCG tree per mode with consistent token identities. CSS contains both modes and supports the system dark theme. MD3 includes 49 color roles, six palettes, 15 base text styles, radii, state opacity, elevation, and motion.

`adaptCoreTokensToMaterial(theme, bindings, { light, dark })` maps explicitly selected color tokens to MD3 roles. Each binding maps an MD3 role to a source token's `path/name`. The adapter rejects unknown roles, missing values, and ambiguous identities. `materialThemeToCoreTokens(theme, mode)` returns a shared token collection.

MD3 colors use [Material Color Utilities](https://github.com/material-foundation/material-color-utilities) version 0.3.0 under Apache-2.0. See `generators/md3/NOTICE`. The `material` profile in Alma Colors is an earlier OKLCH approximation. Other MD3 values follow the [color roles](https://m3.material.io/styles/color/the-color-system/) and [typography](https://m3.material.io/styles/typography/overview/) scales.

## Graphify

```sh
pnpm graph:update
pnpm graph:query "How does the MD3 adapter resolve token bindings?"
pnpm graph:watch
```

Install the optional Graphify CLI with `uv tool install graphifyy`. The generated graph lives in `graphify-out/`. AST indexing runs locally without an API key.

The editor's DTCG 2025.10 schemas in `apps/alma-tokens-builder/src/theme/schemas/` come from the [official schema set](https://www.designtokens.org/schemas/2025.10/format.json). The compiled validator checks exports in the browser.
