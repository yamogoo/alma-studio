# Themes, tokens and geometry

### Code-first Classic themes

Use the [TypeScript declaration](../../packages/core/compiler/examples/classic.ts) and [build script](../../packages/core/compiler/examples/buildClassic.ts) after building the workspace. Run `node packages/core/compiler/examples/buildClassic.ts > classic.css` from the repository root on Node 22.18 or newer. The build script uses a project with independent Focused paint. Deliver the CSS to a precompiled consumer. Keep the project, source JSON and compiler in the build environment.

```ts
import {defineTheme} from '@alma-tokens/core-tokens/theme'
import {initialize, reviewTheme} from '@alma-tokens/compiler'

const {config} = initialize({})
const source = defineTheme({
  preset: 'alma-default',
  archetype: {control: {action: {solid: {background: {hover: 'action.700'}}}}},
  tokens: {'color.text.primary.fg': {path: 'color.role.action.900'}},
  modes: {dark: {tokens: {'color.text.primary.fg': {path: 'color.role.action.100'}}}},
})
const {config: candidate, changed, css} = reviewTheme(config, source)
```

The standalone helper returns its argument. `reviewTheme` validates both appearances, records canonical identities and lists changed IDs. Adopt the candidate after review. Keep the whole config for a project checkpoint. Transfer the sparse declaration with `JSON.stringify(source)` when intentionally rebinding against a different project. In Studio use **Config → Classic theme JSON → Preview changes → Apply theme**. Only JSON is accepted. Reset one field by removing it and previewing again. Reset theme removes the declaration. Existing Vue calls with a name and resolved parent retain their current behavior. The explicit Classic preset selects the serializable form through the Vue entry.

- `meta.color.ref` names source colors. `meta.color.roles` binds them through `baseColor: 'ref.primary'`. Per-mode roles select among shared sources. `meta.color.patterns.validation` holds sparse overrides for Error, Warning, Success and Info.
- `recipes.input.assignments` selects an intent, treatment and status. Use `'shared'` for every feedback part, `'off'` to opt out or specify fill, boundary, value and message separately. Local rows retain the existing paired Light and Dark references. `source: 'fill'` links a boundary to its fill.
- Supply `statePattern` at theme, archetype, intent or treatment level. Tone and alpha each use the nearest complete tuple. An explicit state wins. Offsets index the ordered scale from Default once. An all-zero tuple cancels inherited shifts. The Core 53 scale begins 0, 25, 50, 100, 200, 300. Index 5 shifted by −2 selects 100. Alpha uses the active Foundation scale, including zero.
- Control uses Default, Hover, Pressed, Focused, Selected. Input omits Selected. Both keep shared Disabled. A linked Focused paint requires an explicit independent row in the parent for a full five-column rule. For example, shifting from `action.0` by −1 fails. Choose a base with headroom or specify the affected state directly.
- `tokens` and `modes.dark.tokens` accept public paths, including the configured prefix. Use `{path: 'color.role.neutral.0', alpha: 100}` for a composed color binding. Supply an explicit mapping when a key is retired or refers to a different identity. Build settings stay in the project configuration.

### Layering Button paint

With the connected Classic recipe on Core 53, use the same facet names as the Button recipe. This example uses the starter project's Meadow preset and keeps the scalar channel as the bottom layer.

```ts
const layered = defineTheme({
  recipes: {
    button: [{
      appearance: 'light',
      when: { intent: 'action', treatment: 'solid', state: 'hover' },
      channel: 'background',
      layers: [
        { id: 'wash', source: { kind: 'gradient', presetId: 'meadow' }, opacityRef: 'opacity/40' },
        { id: 'base', source: { kind: 'base' } },
      ],
    }],
  },
})
const reviewed = reviewTheme(config, layered)
```

Deliver the returned CSS including the component and override sheets. The regular Button responds to native interaction. Keep the preset in the project when transferring this declaration. A preset ID is a library key, independent of its display name. Changing its stops updates every linked use. A private variation needs a new preset ID.

- Put the nearest layer first. Each layer has a unique local ID. Omit `opacityRef` for full strength. Set `hidden: true` on an overlay to keep its source without painting it.
- Use `{ kind: 'color', token: 'theme/default/archetypes/controlSurface/intent/action/treatment/solid/state/hover/background' }` for a color source. Background, foreground and border support colors. Only backgrounds support gradients. Group opacity on a preset with multiple visible images is unsupported.
- Include one visible base for required channels. An empty border stack clears the optional border color. Supply `prominence` when enabled. Keep focus outlines separate.
- Local recipe patches take precedence over declarations at the same appearance and selector. Resetting the patch restores the inherited stack. Deleting the declaration restores scalar paint. Existing special background paints must be detached before layering that channel.

### Headless compilation

Build the compiler and its workspace dependencies with `pnpm --filter @alma-tokens/compiler... build`. Use the ESM entry in a Node process without Studio or a DOM.

```ts
import { defaultConfig, normalizeEditorConfig, applyConfiguration,
  readRegistry, registryStylesheet } from '@alma-tokens/compiler'

const core = normalizeEditorConfig(defaultConfig())
const effective = applyConfiguration(core, { typography: { baseSize: 18 } })
const css = registryStylesheet(readRegistry(effective), { prefix: 'alma' }, 'css')
```

`ThemeBuilderConfig` owns editable Core configuration. `ConfigurationPatch` stores explicit ProductDS settings for fonts, seed colors, role mappings, appearance, density, radius and extensions. Pass temporary preview settings as the third argument to `applyConfiguration`. Omit a field to inherit its value. The Vue theme API covers fonts, colors, roles and extensions. Apply Studio appearance, density and radius settings separately when compiling.

Use dot paths such as `spacing.6` in the editor. The shared path utilities preserve existing slash identifiers in stored graphs. `tokenAccess('tokens', 'spacing.6')` produces `tokens.spacing["6"]`. The Core type descriptors expose validation, reference compatibility and export policies. Resource IDs require their owning registry.

Run `node scripts/verify-headless.mjs` after installing dependencies to build and test the infrastructure in a temporary workspace without `apps/` and verify the packed entry points.

### Theme revision preview

Use `previewThemeMigration(config)` from `@alma-tokens/compiler` for an existing Core 44 project. Review the returned conflicts before saving the candidate as a separate revision. An explicit Medium selection keeps the original project on Core 44 until the author resolves it. Migrated themes retain the neutral control intent. The original Button and Input defaults supply the bindings when removing the prominence axis.

For a new project, `initialize({ revision: 45 })` creates editable schema 50. The neutral color role remains available to recipes when the public neutral control intent is off. Use `intentDefinitions(config, 'controlSurface')` to inspect availability and `buttonIntents(config, selection)` to validate a ProductDS restriction. Intent selections use stable role IDs. A default outside the effective selection is an error.

Input keeps `primary` and `plain` as local presentation choices. Existing calls such as `<Input intent="plain" />` map to `<Input presentation="plain" />`. With no semantic intent selected, the input reads its own channel bindings. Use `inputIntents(config, selection)` to check explicit choices against ControlSurface, UIKit and ProductDS. Validation colors take precedence while the field is enabled.

In Code Colors, choose the edit scope separately from the preview theme. The root has Light and Dark values. A nested syntax theme inherits one branch from its parent. Open a token to reset one value, or reset a role or the selected module scope. Reset removes local entries so future parent changes flow through. Preview theme and mode stay local to the panel.

Core 45 custom roles can repeat a channel type. Use `changeChannel` with a lowercase name such as `inner` to create `border-inner`. The channel ID survives a rename or move. Use `changeCustomRole` for structural edits and provide dependent product bindings for review. The compiler checks reference cycles, names and export collisions before returning a new configuration. Collapsing or filtering a column only changes the editor view.

Core 45 uses typography scale 1. The generator option `createTypographyConfig('alma', { semanticScale: 1 })` and the Vue option `font: { semanticScale: 1 }` select the same fifteen styles. Use `typographyRoles` for role guidance and `legacyTypographyBindings` for retired identifiers. Subhead and Caption have one style each. Check migration conflicts before publishing, especially when multiple local sizes would share one calibration. Mobile and HMI generated sizes start at 12 and 16 respectively. Review explicit calibrations against the target display.

Light defines the default implementation. All modes and UI themes share the revision’s token identifiers and types. Edit the shared role to change its identity. Remove a local override to inherit the value again. Check dependencies and Theme Contract Parity before exporting.

Use **Themes → Extends → Archetypes** to add an Intent or override a system Intent. Pick an active base in the same archetype and an existing color role. The editor stores only authored fields in `themes.extended.archetypes`. Use `reviewExtensions({ config, products }, 'cardSurface', entries)` for an atomic review. Include dependent ProductDS layers to check references before removing a definition. A conflict leaves the project unchanged. The effective inventory drives procedural recipes. Explicit component restrictions still apply.

In a ProductDS **Config** view, use **ThemeOverrides** to inspect inherited settings, show local edits, or reset the patch. **Compile CSS delta** compares a full product build with its pinned Core. Load Core `tokens.css` and `themes.css` first, then the product’s `overrides.css` and any product-only `tokens.css`. Keep the exported `theme.json` with its Core revision. Configuration edits recompile the live preview. Temporary context changes do not edit this file.

For headless builds call `compileThemeOverrides(core, coreDependency, overrides)` from the compiler. The result includes the standalone CSS, delta and dependent declarations for a nested preview. The delta supports unlayered token selectors emitted by the compiler. A removed declaration or unsupported condition requires a complete stylesheet replacement. Resolve the diagnostic before shipping. The Vue adapter uses `defineTheme` with the pinned parent. Build-time settings outside its API travel in CSS.

### Module settings and assets

Enable optional packs in **Config → Modules**. Omitted ProductDS settings inherit from the pinned Core revision. **Reset** removes a local setting. The semantic theme extension `themes.modules.code` stays independent of these switches.

```ts
import { defineConfig, defineProductDS, applyConfiguration } from '@alma-tokens/compiler'

const settings = defineConfig({ modules: { userAvatars: true, cardImages: true, cardBanners: true } })
const overrides = defineProductDS({ modules: { userAvatars: false, cardImages: true } }, settings)
const effective = applyConfiguration({ ...core, ...settings }, overrides)
```

Use **Assets** for project images and JSON files. **Modules** contains read-only files such as `module://userAvatars/mira.svg`. Pick them directly or use **Copy to Assets** to make an independent copy with its license. Copy a project reference such as `assets://mira` for an `imageSrc` field. **Bind paths** previews conversion of recognized image paths to stable references. Save the dataset before moving its images. Replace required bindings before disabling a module. Product builds follow included consumers and report unavailable references.

### Border emphasis

In Core 45, set `config.themes.revision.borderPattern = { high: 2 }` to change only the High shift. UI themes can supply a sparse `borderPattern` in their existing scope definitions. Removing a key restores the parent value. The defaults are −1, 0, +1 and −2 available tone steps for Low, Medium, High and Separator. A shift stops at the end of the scale or a contrast reversal. A missing tone or an opacity product that cannot be represented by one reference keeps the exact base composition and reports a diagnostic.

Set `config.themes.revision.borderBindings = { button: 'low', input: 'high' }` to opt recipes into different strokes. Omitted bindings keep the original `border`. The sibling tokens `borderLow`, `borderMedium`, `borderHigh` and `borderSeparator` preserve its DTCG leaf and CSS name. Their registry metadata records the source, shift, tone and opacity. Check the actual backdrop and non-text contrast before switching an interactive recipe.

Vue Separator uses the independent semantic color by default. In a revisioned theme with the generated CSS, set `controlSurface.separator` to `'surface'` to consume the nearest surface separator. A nested theme boundary clears the context. A custom container can call `provideSurfaceSeparator` during setup with a getter for the parent recipe’s separator token expression.

### Surface state tones

Under **Global State Patterns**, edit **Foreground → Default** to shift the automatic text color by whole palette steps. The offset applies to the selected treatment across its intents and prominence levels. A positive step moves toward higher palette indices in Light and lower indices in Dark on the standard scale. Other states retain their own offsets. Authored color references take precedence and WCAG adjustment still runs. Check both appearances in **Resolved Values**.

New configurations use `themes.statePattern.disabledSource = "default"`. Each automatic Disabled channel starts at the resolved Default of the same variant. A zero tone shift preserves that color. The opacity role for the state still applies. Tokens shows the source and its resulting swatch. Resolved Values shows the output. Reset a manual Disabled binding to follow Default again. Older configurations without this setting retain their original anchors, including Default Background for explicit Border offsets.

Use the channel’s **−1** or **+1** action to move the default and visible state offsets together. Inspect the resulting ratios in both modes. Select **APCA** for a signed lightness contrast reading alongside WCAG. WCAG still controls automatic adjustment. Images and gradients need separate visual verification.

**Inherit** clears the channel overrides. **Reset pattern** restores the preset offsets for the treatment and leaves opacity settings intact.

### Outline treatment

In Core 45, choose `outline` in the ControlSurface treatment selector to put the emphasis on the border. The default fill is transparent. Change the state bindings in the same matrix as solid, subtle and transparent. The stroke uses existing geometry and keyboard focus keeps its own ring. Check the border and text against the intended backdrop, especially over a material or image.

Use `treatment="outline"` on Button, IconButton, Toggle or Input. Card can combine the treatment with `material="none"` or a material from the active library. The three original treatments remain the complete inventory for Core 44 projects.

### Geometry

Open **Geometry → Contracts** for shared sizes and spacing. **Geometry → Recipes** shows the consumers of those values. **Platform → Geometry** controls the minimum interaction target separately from visual height.

In the component inspector, open a geometry reference. **Link Token** selects another source. **Edit Token** changes a shared source and shows dependent references. **Local Override** changes the component in the selected appearance and size across densities. Check the draft preview before applying. Reset removes that local change. Older documents retain their component aliases.

Open **Geometry → Recipes** to inspect the active part and state, apply a token override or reset it to its inherited source. Preview controls affect the sample only. Grouped padding writes the logical sides together and preserves independently edited sides when you ungroup them. The Vue profile maps Select trigger styles onto the Core recipe. Use `pnpm --filter @alma-tokens/alma-ui components:check` to check the generated profile.

Choose one platform for each product build. **Platform → Geometry** stores local references by path and density. Reset restores inheritance. In the Core UI Kit, selecting another platform builds a temporary preview without saving a product or changing its history.

### Optional theme modules

On Core 45, **Config → Theme modules** enables UI theme extensions independently of asset modules. Each supplies background and foreground references with Light and Dark bindings. Nested UI themes can override these references and reset to their parent. The Code module keeps its separate syntax domain.

### Authored tokens

Core 53 accepts an optional `authoredTokens` document. It uses DTCG groups and token values. No instances are added when this field is absent. Use the existing type registry for IDs and compatibility. For example, the authoring labels Size, Space and Asset map to `sizing`, `spacing` and `assetReference`.

```ts
import {
  applyAuthored, editAuthored, projectTokenExport, reviewAuthored,
} from '@alma-tokens/compiler'

const draft = editAuthored(core.authoredTokens ?? {}, 'layout.gap', {
  id: 'my-gap', layer: 'semantic', semanticType: 'spacing'
}, { value: 8, unit: 'px' })
const review = reviewAuthored(core, draft)
if (review.diagnostics.length) throw Error(review.diagnostics.join('\n'))
applyAuthored(core, review)
const { text, warnings } = projectTokenExport(core, 'alma')
```

The `org.alma` token extension carries an ID, semantic type and level. The optional `modes` object holds complete overrides keyed by appearance ID. Omitted entries inherit the default, including false, zero or empty text. An alias can reference the same or a lower level. A universal dimension may supply a specialized length within its range. References to individual composite fields use same-document JSON Pointers such as `#/<gradient>/$value/0`. References to arrays occupy a single slot. The review validates the base value and all modes, including changes to sources. Apply rejects stale or invalid reviews.

Use `projectTokenExport` for a selected appearance. The four formats have different preservation guarantees.

- `alma` writes native values plus the complete editable document in `$extensions["org.alma"].authored`, version 1. Pass the parsed file to `readAuthoredDocument` for editing. This retains aliases, modes, additional typography data, gradient geometry, stop IDs and opacity sources. Asset IDs reference project resources. No asset content travels in this file.
- `strict` checks the pinned DTCG 2025.10 schema. Asset IDs, Boolean, Text, Text Case and Text Decoration have no native token representation here. A Boolean used only for shadow inset is materialized with a warning. A gradient with zero stops remains editable in Alma and fails strict export. Geometry and extra typography fields are extension data. Standard typography requires a unitless line height. Absolute values remain separate Line Height tokens and are never silently divided by font size.
- `css` writes resolved custom properties. Typography includes a separate letter spacing property. CSS approximates custom stroke sequences as dashed and reports this substitution. Gradients default to linear at 180 degrees. Radial and conic centers default to 50% on each axis. A single stop paints a solid color. Empty gradients paint none. The effective stop position is clamped to the unit interval. The stop opacity multiplier is applied to color alpha once.
- `ts` writes a resolved read-only object keyed by the original paths.

For project delivery the registry projects authored values by selected appearance and layer. Packages include `authored.json` and resolved documents expose `org.alma.authored` at the root. TypeScript exports `authoredTokens` and web styles use `--<prefix>-authored-<path>` with path separators rendered as hyphens. Use the editable Alma export to retain links across layers.

### Calculated tokens

Run `node packages/core/compiler/examples/calculations.ts` after building Core. The [example](../../packages/core/compiler/examples/calculations.ts) declares a local inset, a shared radius rule, two instances and a Web profile. The two height inputs have IDs `sm` and `lg`. Renaming a label does not change the ID. Use a public dot path for a declaration key and a stable token ID for a stored argument.

In Studio open **Foundations → Tokens**, choose a value and open **Compute**. Select an argument to search for a function or source. Choose **Help** to run a disposable example. **Use calculation** stages the result for review. **Apply changes** commits it. A shared rule affects every linked instance. Detach the rule to keep its input links or explicitly replace the expression with the current value to remove them.

Use `functionRegistry()` to inspect localized labels, ordered parameters, ranges, version, examples and native lowering. Each call has the shape `{op:'alma.multiply', version:1, args:[{token:'sm'}, 0.5]}`. Parameter IDs belong to the pinned signature. Raw code and expression strings are unsupported. An expression can contain up to 63 nodes at up to 12 nested levels. Named rules cannot call named rules.

| Operations | Arguments and result |
| --- | --- |
| add, subtract, min, max | Two compatible numbers, dimensions or durations. Preserve the kind. |
| multiply, divide | Value and unitless factor. Reject zero divisors and nonfinite results. |
| clamp | Value, lower bound, upper bound. Reject reversed bounds. |
| roundToStep | Value, positive step and optional nearest, floor or ceil. Nearest ties go away from zero. |
| setAlpha, multiplyAlpha | Color and fraction in [0, 1]. Replace or multiply alpha once, respectively. |
| shiftTone | In-gamut sRGB and signed HCT points. The Material solver uses 8-bit sRGB. A zero shift preserves the exact input. Inspect requested and achieved tone on the step. |
| mix | Two in-gamut sRGB colors followed by the second color's weight. Use premultiplied linear sRGB. At zero combined alpha the interior result is transparent black. Endpoints are exact. |

Host libraries are trusted build inputs. Pass the result of `defineConfig({modules:{functions:[accessibility()]}}).modules` as the resolution context. The optional contrast function needs an opaque background. An empty array leaves the built-ins available. Keep callbacks outside project JSON. Restore the pinned library to recover an unavailable function. Review replacement explicitly.

### Web delivery

Choose **CSS → Transformations** in the token export controls. Historical projects retain their previous settings. New profiles start in hybrid mode. Supply IDs in `runtimeTokens`. Static mode accepts no runtime inputs. Rebuild a snapshot when its sources change. Dynamic mode retains eligible primitives and native arithmetic. Hybrid mode retains selected live paths and folds static branches. The conservative browser profile rejects required live HCT, color operations, step rounding, variable divisors, variable clamp bounds and unsupported field extraction. No consumer script is required.

Inspect `compileAuthoredWeb(...).manifest` for emitted names, baseline and references. The combined registry adds the configured prefix and authored namespace. Set writable variables on the root or on an element bearing `data-alma-scope`. Each declared boundary recomputes inherited formulas and aliases. An arbitrary descendant without this attribute has no such guarantee. The [radius example](../../packages/core/compiler/src/editor/dtcg/radiusExample.ts) is opt-in. With scale 1.5, the panel is 21 px and the button is 12 px.

Convert lengths with a positive root size. Set `keepPx: ['borderWidth']` to exempt strokes. The exporter serializes typed children before composing shadows, borders and transitions. Strict references reject a lossy fallback. RGB preserves fractional alpha. HEX requires an exactly representable alpha byte. Portable DTCG 2025.10 carries a selected typed snapshot and supported references. Reopen the extended document to restore the editable tree. If the fallback changed externally, choose the original source or the portable values. Sass and Style Dictionary are reference consumers only.
