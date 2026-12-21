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

The Components workspace's source preview follows the selected component. Its Component, Styles and Related tabs display the original Vue source, imported SCSS, shared styles and local contract files. Large files are loaded on demand and can be searched, paged and copied in full.

The **Templates** section includes `LoginForm` and `RegistrationForm`. The host application handles `@submit` and passes `pending`, `error`, or registration `success` to display the result. The `provider` and `footer` slots accept an external sign-in button and links to application documents.

ColorPicker supports HEX and RGB input, HLS and RGB surfaces, opacity, and horizontal layout. ColorInput shares the picker and preserves partial values during editing.

`Code` and `CodeBlock` use PrismJS for syntax highlighting with the shared code typography. In the editor, **Themes → Alma → extends → Code Colors** exposes the Code Colors palette for Light and Dark, including a live language preview. The runtime and exports use the `--alma-color-extension-code-syntax-*` token family.

The Custom roles tab in `extends` supports adding independent background, foreground and border channels, each with a color and an optional opacity reference for Light and Dark. Nested roles copy the parent role's channel configuration. Interactive roles inherit Alma state generation, and their authored opacity references are carried into the generated states.

**Themes → Alma → default** opens the archetype editor. The page toolbar also selects composition mappings, semantic opacity roles, component appearance and relationships. Surface state generation is configured in its Global Settings tab.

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


### Optional Tauri 2 runtime

Alma's Vue components keep their existing contracts. `@alma-tokens/ds-vue/tauri` adds read-only native runtime integration to a Vue 3.5 application. The framework-independent adapter owns host detection, current-window events and DOM attributes. Vue exposes that state through an app-local plugin and the existing theme resolver. `@alma-tokens/ds-vue/runtime` provides the same browser adapter, types and Vue integration for custom or simulated hosts without importing any Tauri API.

The main Vue entry point and normal web builds require only the existing Vue dependencies. The Tauri entry point uses the two optional peer dependencies below, tested with `@tauri-apps/api` 2.13.0 and `@tauri-apps/plugin-os` 2.4.0. Install them in an application that opts into the native entry point.

```sh
pnpm add @tauri-apps/api@^2 @tauri-apps/plugin-os@^2
```

In an existing Tauri 2 project, run `pnpm tauri add os` to add and register the OS plugin. The equivalent Rust builder registration is `.plugin(tauri_plugin_os::init())`. See [Tauri OS Information](https://v2.tauri.app/plugin/os-info/).

```ts
import { createApp } from 'vue'
import { createAlmaTauri } from '@alma-tokens/ds-vue/tauri'
import App from './App.vue'
import '@alma-tokens/ds-vue/runtime.css' // after the DS styles

createApp(App)
  .use(createAlmaTauri({
    platform: 'auto',
    syncTheme: true,
    syncWindowState: true,
    syncProfile: true,
    profiles: { macos: 'desktop', windows: 'desktop', linux: 'desktop', ios: 'mobile', android: 'mobile' },
  }))
  .mount('#app')
```

The existing `@alma-tokens/ds-vue` component imports supply their normal styles. The optional `runtime.css` contains generated geometry foundations and host layout utilities. The example can also run in an ordinary browser. For a runnable Vue frontend in this workspace, use `pnpm --filter alma-examples dev:tauri` (port 5181) or `pnpm --filter alma-examples build:tauri`. The latter produces `apps/examples/tauri/dist/index.html`. In a Tauri host configured in `apps/examples/src-tauri`, the corresponding `build.devUrl` is `http://localhost:5181` and `build.frontendDist` is `../tauri/dist`. Set the build commands to the example scripts. The regular workbench example retains its original entry point. Storybook's **Foundations / Runtime / Tauri** story simulates the five operating systems and web with editable theme, focus and density controls.

```ts
import { useTheme } from '@alma-tokens/ds-vue'
import { useAlmaRuntime } from '@alma-tokens/ds-vue/tauri'

const runtime = useAlmaRuntime()
const { themeMode, resolvedTheme, setThemeMode } = useTheme()
const { platform, systemTheme, isFocused, isMaximized, isFullscreen,
  scaleFactor, isTauri, isReady, profile } = runtime

setThemeMode('system')
```

`runtime.state` contains `runtime` (`web` or `tauri`), `platform` (`macos`, `windows`, `linux`, `ios`, `android` or `unknown`), `systemTheme` (`light`, `dark` or `null`), `focused`, `maximized`, `fullscreen` and `scaleFactor`. Boolean and scale values are nullable when unavailable. `isReady` indicates completion of initialization, including partial capabilities. Consumers receive readonly reactive state, with independently scoped instances for each app and window. The native entry uses the official `isTauri()` check, queries the current window and subscribes to theme, focus, resize and scale events. Geometry queries are coalesced during resize. Each listener is released on disposal, unmount or HMR, including listeners that resolve after disposal. See the [Tauri window API](https://v2.tauri.app/reference/javascript/api/namespacewindow/) and [runtime detection](https://v2.tauri.app/reference/javascript/api/namespacecore/).

| Option | Behavior |
| --- | --- |
| `root` | Existing HTMLElement or getter returning an element, defaults to `document.documentElement`. Supply the scoped element before installation. |
| `platform` | `auto` or explicitly chosen OS, with unsupported OS normalized to `unknown`. |
| `syncWindowState` | Defaults to `true`. Set `false` for theme and profile integration alone. |
| `syncProfile` | Defaults to `true`. Set `false` to retain the app's platform/profile scopes. |
| `profiles` | Optional OS-to-profile mapping, using the existing Alma profile identifiers. |
| `profile` | Explicit profile, takes priority over automatic mapping. |
| `syncTheme` | Defaults to `true`. Set `false` when the host already manages its appearance separately. |
| `theme` | Explicit `light`, `dark`, `system` or configured custom appearance. An existing root `data-theme` is an explicit selection unless this option is supplied. |
| `appearances` | Map of exported custom appearance IDs to their Light/Dark color mode, e.g. `{ 'dark-contrast': 'dark' }`. Load the corresponding authored theme CSS. |
| `defaultThemeMode`, `defaultAppearance` | Initial preference (defaults to system) and fallback appearance when the system preference is unavailable. |
| `storageKey` | Defaults to `alma.theme-mode` for the document, disabled for local roots. Pass a custom key for scoped persistence or `null` to disable it. |

The Vue plugin provides the same `useTheme()` API used by web applications. Initialize the plugin before mounting Vue and use `useTheme()` within the app to share its controller. The explicit application theme (including explicit system mode) takes priority over the saved/user selection, then the operating system preference and the configured fallback. `runtime.theme?.setThemeOverride(null)` releases an application override. `runtime.theme?.setAppearance('dark-contrast')` selects a configured custom theme, and `runtime.theme?.resolvedAppearance` exposes its selected identifier. Media changes resolve only through the system preference, and the controller writes the existing `data-theme` and `color-scheme` without regenerating tokens. In web and when native theme APIs fail, it uses `prefers-color-scheme`. A scoped theme restores the previous attribute and color scheme on disposal.

The adapter writes `data-alma-runtime`, `data-alma-platform`, `data-alma-system-theme`, `data-alma-window-focused`, `data-alma-window-maximized`, `data-alma-window-fullscreen` and `data-alma-window-scale-factor`. It omits unavailable window attributes and restores previous attribute values on disposal. Its resolved profile is exposed as `data-alma-foundation-profile`. The existing `data-platform` represents the corresponding platform carrier. Desktop OSes select `desktop`, and iOS/Android select `mobile` by default. Web remains on the existing Vue profile unless configured. The optional CSS is produced by the same Foundation generator and rebinds dependent geometry aliases for `web`, `desktop`, `mobile`, `hmi` and the bundled `desktop-modern-ide` baseline. It retains the independent `data-density` scope. The specialized profile `android-material3` has a different vocabulary and needs its authored profile export. The existing Vue stylesheet's compiled responsive typography breakpoint remains part of that stylesheet. Applications can supply their own prebuilt profile and appearance exports using the same attributes.

The optional stylesheet also provides `alma-runtime-safe-area`, `alma-runtime-system-font`, `alma-runtime-window-status` and `alma-runtime-scrollbar` classes for host layout, with the configured CSS prefix. It uses existing semantic roles for inactive status and scrollbar colors, native system font fallback, safe area environment variables and forced-colors focus. Existing component recipes, hover, keyboard focus, native pointer/hover media queries and reduced motion rules continue to apply across all platforms. Density and input modality are independent of the detected OS.

For a non-Vue host, use `createTauriRuntimeAdapter(options)` from `/tauri`, or `createRuntimeAdapter(options, source?)` from `/runtime`. Call `await adapter.start()`, read `adapter.state`, subscribe with `adapter.subscribe((state, ready) => ...)` and call the returned unsubscribe function plus `adapter.dispose()` when finished. A custom `RuntimeSource` receives a connection with `update`, `active`, `syncWindowState` and `addCleanup`. `createAlmaRuntime(options, source?)` and `createRuntimeContext(options, source?)` expose that same adapter to Vue without native dependencies. The adapter starts only in a browser. SSR imports and installs the plugin safely using per-app state. For consistent hydration, use the same explicit initial theme on both sides if the server renders theme-dependent markup.

#### Tauri capability

Grant the read-only permissions to the intended application window in `src-tauri/capabilities/alma-runtime.json`. Example for a window labeled `main`.

```json
{
  "identifier": "alma-runtime",
  "windows": ["main"],
  "permissions": [
    "os:allow-platform",
    "core:window:allow-theme",
    "core:window:allow-is-focused",
    "core:window:allow-is-maximized",
    "core:window:allow-is-fullscreen",
    "core:window:allow-scale-factor",
    "core:event:allow-listen",
    "core:event:allow-unlisten"
  ]
}
```

The OS plugin installer may add `os:default`. The `os:allow-platform` permission is sufficient for this integration. When `syncWindowState` is off, only the OS, theme and event permissions are needed. On mobile, omit the maximize/fullscreen permissions. The integration uses read-only native APIs. Window decorations and mutations remain under application control. See [Tauri core permissions](https://v2.tauri.app/reference/acl/core-permissions/) and [capabilities](https://v2.tauri.app/security/capabilities/).

#### WebView compatibility

The native host uses its installed WebView engine. The existing DS CSS needs a modern engine with OKLCH, relative colors, `color-mix()`, CSS custom properties, `@scope`, `:has()`, logical properties and dynamic viewport units. Sass compiles nesting in the existing build. Container queries and backdrop filters can be used where supported. The runtime layer feature-detects scrollbar styling with `@supports`, uses native safe-area environment variables with zero fallbacks, and preserves forced colors and reduced motion. JavaScript transpilation does not provide CSS color or cascade support. Older engines lacking relative colors or scoped styles require a separately calibrated compatibility profile and are outside the current modern CSS target. The application can check `CSS.supports('color', 'oklch(from red l c h / 0.5)')`, `CSS.supports('selector(:has(*))')` and `'CSSScopeRule' in window` in a WebView before deploying to older systems. See [Tauri WebView versions](https://v2.tauri.app/reference/webview-versions/) and [MDN CSS scope](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@scope).

| Host | Engine | Runtime capabilities | Validation |
| --- | --- | --- | --- |
| Web | Modern browser | Browser theme, optional explicit profile, native window values unavailable | Browser fallback and mocked runtime tests |
| macOS | WKWebView | OS, theme, focus, scale, maximized/fullscreen via resize events | Mocked, native host pending |
| Windows | WebView2 | OS, theme, focus, scale, maximized/fullscreen via resize events | Mocked, native host pending |
| Linux | WebKitGTK | OS, theme and window state where compositor/WebView supports them | Mocked, native host pending |
| iOS | WKWebView | OS, theme, focus and scale where supported, desktop window states unavailable | Mocked, native host pending |
| Android | Android System WebView | OS, theme, focus and scale where supported, desktop window states unavailable | Mocked, native host pending |

Window state is best-effort if permissions or a platform capability are unavailable. The native window theme is the effective host theme, which may itself be overridden by the Tauri app. TitleBar, WindowControls, DragRegion, desktop menus/toolbars, StatusBar and system accent color are future integrations that can consume this runtime state. The existing runtime state is sufficient for these future component bindings.

Run `pnpm --filter @alma-tokens/ds-vue test:tauri:web-bundle` to verify the default web entry while all Tauri imports are blocked. Build the runtime CSS, optional sample and Storybook before running `pnpm --filter @alma-tokens/ds-vue test:tauri:browser`. The browser suite exercises the web fallback, Storybook simulation, component theme switching and nested profile scopes with Playwright Chromium and WebKit. Unit tests mock the official native API and exercise unavailable APIs, cleanup and SSR. Native Tauri windows require their own platform validation.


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
