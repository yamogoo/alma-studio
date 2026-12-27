# Alma

**AI-native design system engineering for Tauri 2 and Vue.**

Alma is an open-source platform for building, configuring, validating and exporting cross-platform application design systems from a single declarative core.

Designed for complex applications, developer tools, IDEs, dashboards and embedded interfaces.

**Desktop-first. Cross-platform. Semantic-first. Constraint-driven.**

## Philosophy

**Stable Composition — Faceted Presentation — Contextual Resolution.**

Alma approaches design systems as structured, executable models rather than collections of tokens and components.

```text
Traditional DS = Tokens + Components + Documentation

Alma = Schema + Context + Constraints
     + Resolution + Composition
```

Component configurations are derived from semantic archetypes, typed contracts, contextual properties and reusable rules.

The objective is to formalize design decisions and make their application predictable, traceable and machine-readable.

## Capabilities

- **Design Tokens** — foundations, typography, color generation, semantic roles and nested themes.
- **Semantic Archetypes & Geometry** — typed properties, reusable relationships and contextual dimensions.
- **Component Contracts** — functional anatomy, slots, constraints and composition rules.
- **Facet & State Matrices** — declarative variants and interaction states.
- **Responsive Matrix** — window- and container-based overrides and reusable patterns.
- **Platform Contexts** — device capabilities, interaction requirements and geometry adaptation.
- **Product Design Systems** — inheritance, local overrides and independent product configurations.
- **Motion & Materials** — reusable animations, effects and procedural materials.
- **Validation** — accessibility, token integrity, dependency tracing and structural diagnostics.
- **Documentation & Export** — generated guidelines, DTCG, CSS, SCSS, TypeScript, JSON and machine-readable contracts.

## Architecture

```text
Alma Studio
    │
    ├── Core
    │   ├── Semantic Schema
    │   ├── Tokens & Themes
    │   ├── Geometry & Platform Profiles
    │   ├── Resolution & Validation
    │   ├── Matrices & Patterns
    │   └── UIKit & Component Contracts
    │
    ├── Product Design Systems
    │   ├── Desktop
    │   ├── Mobile
    │   └── Embedded / HMI
    │
    └── Export
         ├── Tokens & Contracts
         ├── Component Definitions
         ├── Documentation
         └── Vue Runtime
                ├── Tauri 2
                └── Web
```

Core defines a universal semantic language. Each ProductDS independently configures its theme, geometry, platform context, component recipes and composition patterns.

A ProductDS is a contextual parameterization of Core, not a fork of Core.

Alma separates platform-independent definitions from runtime implementation. Vue is the reference implementation, not a limitation of the underlying model.

## Deterministic Resolution

Alma resolves component properties through explicit semantic references, contextual inheritance, facets, states and constraints.

```text
Semantic Reference
    ↓
Context
    ↓
Inheritance & Overrides
    ↓
Constraint Validation
    ↓
Resolved Value
```

The resolution engine is designed around the following invariants:

| Invariant | Requirement |
| --- | --- |
| Determinism | Equivalent inputs produce equivalent results. |
| Traceability | Every resolved value has identifiable provenance. |
| Explicit precedence | Override priorities are formally defined. |
| Context isolation | Independent ProductDS contexts do not interfere. |
| Termination | Invalid and circular dependencies are detected. |
| Incremental equivalence | Partial resolution matches full resolution. |
| Serialization equivalence | Export and import preserve semantic definitions. |
| Constraint soundness | Invalid configurations cannot silently enter validated exports. |

These invariants are architectural requirements and verification targets.

## AI-native by design

Alma separates **probabilistic composition from deterministic property resolution**.

```text
Natural Language
    ↓
AI Agent
    ↓
Typed Component Composition
    ↓
Constraint Validation
    ↓
Deterministic Resolution
    ↓
Visual Result
```

Instead of generating individual visual properties, AI agents operate on semantic contracts, component definitions and permitted configurations.

This approach aims to improve reproducibility, semantic consistency and cross-platform adaptability while preserving expressive capabilities.

MCP integration is part of the development roadmap.

## Research foundations

Alma draws on established principles from Model-Based UI Design, Model-Driven Engineering, Constraint-Based Layout, Context-Aware Computing and Software Product Line Engineering.

Selected research:

- Badros, Borning & Stuckey (2001). [The Cassowary Linear Arithmetic Constraint Solving Algorithm](https://doi.org/10.1145/504704.504705).
- Gajos, Weld & Wobbrock (2010). [Automatically Generating Personalized User Interfaces with Supple](https://doi.org/10.1016/j.artint.2010.05.005).
- Heymann & Degani (2007). [Formal Analysis and Automatic Generation of User Interfaces](https://scholar.google.com/scholar?q=Formal+Analysis+and+Automatic+Generation+of+User+Interfaces+Heymann+Degani).

### Research hypothesis

> A typed, constraint-driven and context-aware design system can reduce the variability of AI-generated interfaces while preserving cross-platform adaptability, semantic consistency and deterministic visual resolution.

Future empirical evaluation will examine constraint violations, visual consistency, accessibility, generation reproducibility and manual correction effort.

Existing research provides conceptual foundations, not direct empirical validation of Alma.

## Target platforms

Tauri 2 is the primary application runtime target.

| Platform | Runtime |
| --- | --- |
| macOS / iOS | WKWebView |
| Windows | WebView2 |
| Linux | WebKitGTK |
| Android | Android WebView |
| Web | Modern browsers |

Mobile support targets Tauri WebView applications rather than separate SwiftUI or Jetpack Compose implementations.

## Technology

Vue 3 · TypeScript · Ark UI · CSS / SCSS · Tauri 2 · DTCG

## Quick start

Requires Node.js 22.18+ and pnpm 10.34.10.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Development commands:

```sh
pnpm build
pnpm test
pnpm typecheck
pnpm storybook
```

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

Open **Geometry → Recipes** to inspect the active part and state, apply a token override or reset it to its inherited source. Preview controls affect the sample only. Grouped padding writes the logical sides together and preserves independently edited sides when you ungroup them. The Vue profile maps Select trigger styles onto the Core recipe. Use `pnpm --filter @alma-tokens/ds-vue components:check` to check the generated profile.

Choose one platform for each product build. **Platform → Geometry** stores local references by path and density. Reset restores inheritance. In the Core UI Kit, selecting another platform builds a temporary preview without saving a product or changing its history.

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

In Studio, open **Themes** and expand **Semantic contracts** to review a migration, change intent generation or adjust the action background limit. **Semantic Replacer** previews role references and conflicts before applying a rename or removal. Resolve base and inverse references separately. Use version history to restore a prior revision after further edits.

In UI Kit, browse by function, filter by capability or search by purpose or archetype. Open **Component contract** for the selected component’s anatomy, slots, inheritance and dependencies. `projectUIKit(catalog)` derives the same information from the effective catalog. A category change never changes an ID or enables new children.

Open **Component registry** to inspect logical parts, behavior providers, dependencies and lifecycle. Planned entries have no renderer. The public `componentRegistry(catalog, manifest)` projection accepts the Vue DS component manifest as data. Use `componentImpact` to trace dependencies and consumers. A reference alias never replaces an existing owner's anatomy.

In a composition, select a part and expand **Identity** to set or clear its optional public ID. Names are local to each instance. Addressable screens also require a unique screen ID. Public IDs are independent of internal binding keys and visual facets. Check external callers after renaming.

In Product DS, open **Availability** to review affected definitions and instance paths before excluding a component. Diagnostics replace unavailable previews, including internal dependencies. Re-enable the component to restore them. Resolve every affected path before exporting.

Use **Communication** to declare a shared field on a composition. In **Facets**, bind a compatible property to the field. Enable **Two-way** for a writable model. A provided alias can cross layout boundaries to a typed context consumer. Each instance owns its live values. Use **Event scope** to declare senders and subscribers, then choose the corresponding output in **Interactions**. **Show when** removes the part from the active tree. **Visibility** keeps it mounted. In Interact, open **Communication log** to inspect changes or reset the runtime.

In the component inspector, open **Interactions** on a part to configure pointer hit testing, ordered event guards, listener options and actions. Choose **Instance** for a local override. Use **Interact** to try it. A child with explicit **auto** can receive pointer input beneath a parent with **none**. Keyboard focus stays independent. Use a declared output or a writable boolean state as an action target.

Use **Build inclusion** to select definitions, parts or workspace branches for delivery. Excluding an ancestor keeps each local choice. **Build Preview** shows the effective selection. Download **Build manifest** to inspect excluded IDs, dependencies, assets and diagnostics. The project preserves the editing source, while Product JSON contains only the effective build.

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

### ProductDS component definitions

Open **Product DS → Components** to work with the effective definitions of a product. Each definition has one canvas section. Adding the same UIKit source again opens its definition. Choose **Create specialization** to derive a separate component. **Pages** preserves authored sheets and their positions. Select a UIKit instance and choose **Create Component from Instance** to derive a definition while keeping the original instance intact.

Use **Component** to inspect the master, composition tree and facets. **Preview** uses temporary inputs. **Add Usage** saves a linked example with its own inputs. Examples can reference other ProductDS definitions. Visibility controls inclusion in documentation. Required and forbidden conditions apply to the definition in the chosen context. Recommendations and classifications are guidance. **Reset preview** discards only temporary changes. In the UIKit editor, **Edit** selects anatomy and **Preview** enables native interaction.

### Responsive previews

In **Product DS → Pages → Application**, register a local component as a screen and create an application. Place snapshots on a sheet, choose a scenario, then edit local overrides under **State and bindings**. A connection starts as documentation. Assign a public event to apply its target snapshot or select an existing action. A snapshot transition retains unmentioned state. An action uses the live state and Router, and its target supplies expectations only.

Choose **Authentication example** for an editable flow. Play it, stop playback and choose **Connect Auth Store** to use the typed Pinia adapter. Capture explicitly to keep a runtime state. Captions, scenarios, device frames and playback traces stay outside production delivery. Application code blocks support local TypeScript inspection. Preview executes only installed adapters. Imported code blocks never execute in the editor.

In **Product DS → Localization**, add a BCP 47 locale or load the Account Settings example in a product without a registry. Open **Text source** to convert a literal, then edit translations by key. Use named parameters such as `{name}`. Plural messages use Vue I18n pipes in the displayed order of the locale’s supported Intl categories. Select **Compare locales** for a sheet and **Validation** to measure rendered instances after fonts load. The preview selector changes inherited languages. An explicit snapshot language takes precedence. The JSON editor imports one language with an explicit merge policy. Enable **Keep dynamic keys** for unknown external consumers.

To try a layout, choose **Alma Frost** in **Version history → Workspace template** when creating a ProductDS. In **Product DS → Workspace**, choose **ApplicationShell** as the sheet template and name the new page. Use **Add to View** to insert a compatible layout or derive a linked layout from GridLayout. **Edit source** opens the shared definition. **Return to composition** takes you back to its caller.

Select a composition on a page and choose **Create Responsive Preview**. Each App preview references that same composition. Choose a preset in the canvas toolbar, type logical dimensions or drag a resize handle. Use **Responsive Matrix** to inspect rules. The ruler uses the active matrix thresholds. Zoom and pixel ratio leave logical widths unchanged. The inspector can save a custom preset on the view, simulate safe areas or wrap the App in a device frame. Disable **Bind App to Screen** to test another logical size inside the preset screen.

The document keeps the preview settings for undo and restore. Production builds unwrap the editor views and use the source instance's inclusion setting. They retain responsive rules and omit simulated device settings.

### Studio projects

Studio is a separate checkout under `apps/`. Open **Version history** to name the current revision or create a ProductDS. Use the sidebar to open Core or a product. ProductDS revisions pin an exact Core revision. Review a Core update before applying it. Restoring a revision preserves later history. Versions and embedded assets live in the local project or browser draft. Clearing site data removes that history.

**Settings** groups project platforms, accessibility and appearance alongside device preferences. Find output options in **Export**. **Config** shows inherited values and local edits. Reset a field to resume inheritance. Product JSON containing settings can be imported into a product pinned to the same Core revision.

## Repository

| Directory | Purpose |
| --- | --- |
| `apps/alma-tokens-builder` | Alma Studio |
| `apps/examples` | Application examples |
| `generators/` | Standalone token generators |
| `packages/core/` | Core model, headless compiler and exporters |
| `packages/ds-vue` | Vue design system and runtime |
| `packages/tokens` | Runtime styles and recipes |
| `specs/` | Implementation specifications |
| `docs/` | Technical documentation |
| `AGENTS.md` | Agent development instructions |

Alma follows a specification-driven development approach. Architectural requirements, implementation constraints and acceptance criteria are maintained in `specs/`.

## Project status

Alma is under active development.

The current focus is Core stabilization, contextual resolution, the visual design system editor and Tauri 2 integration.

Some described capabilities are still being implemented. Cross-platform compatibility and the research hypothesis remain subject to validation.

---

**One declarative core. Multiple platforms. Built for humans and AI agents.**
### Contextual inputs

Declare a read-only communication field with `kind: 'environment'`, a registry key such as `env.viewport.width`, a stable consumer part ID in `environment.consumer` and the domain returned by `environmentDomain(environmentRegistry[key])`. Bind the resulting `@fieldId` like any other typed source. Supply `initial` only for a deliberate fallback. Platform and Foundation are fixed by the build. Use `environmentManifest(product)` to inspect provider requirements.

For SSR, pass a request-local `runtime` with phase `server` to `resolveComponent`. Transfer `environmentSnapshot(tree, product.base.revision)` with the framework payload. For JSON embedded in HTML use `serializeEnvironment`. Supply only transferable public preferences. Restore the same product and snapshot on the first client render. Activate measurement after hydration. Unknown backdrops require explicit bindings or review before making contrast claims.

### Spatial compositions

Use `appendSpatial(definition, 'IDE', 'main')` to add a layout with stable child slots. The state input `main-expansion` accepts `collapsed` or `expanded`. The `main-interaction` facet selects `overlay` or `container`. Preserve the part IDs when overriding a recipe. The region controls layout participation while the nested Container retains its own geometry and appearance. Store runtime expansion and resize preferences outside the design document. The exported layout references existing sizing and motion tokens.

### Composition tree

Use `compositionIndex(componentRegistry(catalog, manifest), product, context)` to inspect allowed slot choices, anatomy, cardinality and parent paths. Omit the product for the original UI Kit. Expand a library row to inspect a branch. Search opens matching owner paths temporarily. Clearing search restores saved disclosures. Use Layers for the actual instance. A composition path grants no additional insertion rights.

Select a slot in **Layers** or **Inspector → Composition**. Paste appends content. Use **Replace** to change an occupied single slot. Slot context passes declared values to direct subscribers. Forward them explicitly at the next slot boundary.

Core UIKit publishes both Field purposes in `fieldSlotContracts`. The ID `field.default.control` selects a single replaceable control. The ID `field.default.structural` selects ordered form content such as labels, controls and hints. Existing constraints with unknown origins retain their saved limits and accepted components. **Reset to UIKit** asks for a purpose only if the Field has no pinned ID. An incompatible choice leaves the slot and its children unchanged. Subsequent resets restore the pinned contract.

### Responsive sizing

In **UI Kit → Properties**, open **Sizing** in the right inspector. For a composition select the part in its inspector. **Responsive → Extends** assigns a reusable pattern. Choose the measurement source, axis and boundaries, then assign a value. The lower boundary belongs to the interval and the upper boundary belongs to the next one. A blank upper boundary leaves the interval open. The playhead, zoom and simulated dimensions belong to the preview.

Choose `self` to follow the current recipe for that property, including changes of Size and density. Reset removes the local record and reveals the inherited assignment. For example, when a shared pattern sets a compact height, Button can opt into its own height at the same address. Resetting that segment applies the compact height again. A pinned reference keeps following the pattern. Detach copies the effective rules.

For a headless consumer, read the product from the export with its pinned catalog and Foundation. Preserve the matrix when saving the product. Use `resolveComponent` for a composition and `resolveResponsive` for one catalog target.

```ts
import { unpack, responsiveTokens, resolveResponsive, validateComposition } from '@alma-tokens/compiler'

const product = unpack(document.product)
const context = { ...pinnedContext, mediaTokens: responsiveTokens(foundations) }
const errors = validateComposition(product, context).filter(issue => !issue.warning)
if (errors.length) throw new Error(JSON.stringify(errors))

for (const width of [360, 960]) {
  const decision = resolveResponsive(product, context, 'button', { 'env.container.width': width })
  console.log(decision.props, decision.style, decision.winners, decision.unavailable)
}
```

Measure the parent allocation before transforms. Keep per-host measurements separate. Keep a missing measurement unavailable until the host supplies it. Use `responsiveCss` only for the independent declarations it emits. Resolve the remaining rules through the same component session. Legacy products may omit the matrix.

### Optional theme modules

On Core 45, **Config → Theme modules** enables UI theme extensions independently of asset modules. Each supplies background and foreground references with Light and Dark bindings. Nested UI themes can override these references and reset to their parent. The Code module keeps its separate syntax domain.

### Surface materials

Store reusable custom materials in `assetFiles.materials` and assign their stable IDs through the existing `themes.surfaceMaterials.materialRecipes` bindings. Use `projectMaterials(config)` when passing a project to the Vue theme provider. A material can extend another preset and supply sparse light and dark patches. Moving or renaming its file preserves references.

To combine materials, choose **Create or copy → compose**. A preset such as `{ layers: ['floatingChrome', 'frostedGlass'] }` keeps one assignment ID. Layers paint from bottom to top. Only Frosted Glass can sample the painted layers below. Edit each source preset for appearance-specific values. Nested composites and unresolved layer IDs are rejected. Meta Effects also accept additional layers, combined as shadows and filter operations.

For Mesh Gradient, enable `modules.paperShaders` and use `module://paperShaders/meshGradient` or extend it in Assets. The WebGL2 adapter loads on demand and uses the nearest theme's CSS variables for bound inputs. Reduced motion keeps a static frame. Forced colors and reduced transparency use a standard surface. Disabling the module preserves authored references for recovery. Restore the module or replace those references before delivery.

### Shape contours

Use `Shape` for a noninteractive visual layer. Pass a definition or a stable reference such as `shape.technical.chevron`. The host owns focus, sizing and interaction. The paint layer delegates intent, treatment and materials to Surface. Use `clipContent` for decorative content and leave interactive descendants unclipped. The default layout keeps the host rectangular.

The optional modules `basicShapes`, `technicalShapes`, `expressiveShapes` and `pixelShapes` enable system presets in the asset library. Store project contours under `assetFiles.shapes` with IDs starting with `shape.custom.`. Bind a role through `themes.default.geometry.shapes`. A radius accepts a number or a registered Foundation reference such as `sizing.radius.2`. Fixed dimensions use pixels and proportional dimensions use percentages of the shorter side.

The vector importer accepts a single closed path or polygon in an SVG with a viewBox. It flattens curves to normalized points. It rejects open paths, intersections, scripts, external references and illustration layers. Shape data travels in the component recipe extension and the web shape manifest.

### Procedural material pack

Enable `modules.proceduralMaterials` and choose a system preset in Assets → Materials. Extend a preset for local edits. The same procedure controls the preview and the delivered material. Bind colors and scalar parameters through the material bindings. Static mode renders on changes, animated mode uses the shared scheduler, interactive mode follows the pointer. Reduced motion freezes playback. Reduced transparency keeps the underlying surface.

Call `provideLightingScope('isolate')` in a Vue parent. In a descendant call `useLightEmitter(elementRef, () => ({color:'resolvedSurface.background', intensity:1, radius:160, falloff:2}))`. Use `merge` to admit parent lights. Reactive Glass uses the nearest sources within the selected quality budget. Its edge lighting approximates rounded bounds inside the actual clip. Low quality uses CSS. Neither path simulates physical ray tracing. Sample contrast checks the procedural layer against light and dark backdrops. Verify actual text on the final composite.

### Squircle geometry

Use `makeShape('squircle','App icon',{topLeftRadius:'sizing.radius.2',cornerSmoothing:.6,preserveSmoothing:'on'})` for a Shape asset. Set the other three radii independently. Radius controls corner extent. Smoothing controls curvature continuity from 0 to 100% and accepts a normalized numeric binding such as `opacity.alpha.48`. Compare 30%, 60% and 100% against Round in Assets → Shapes. Try Avatar, Card, Button or Image Container with the same outline, Frost or Liquid Glass material.

The adapter caches 512 paths at logical dimensions. The stroke is twice the requested width clipped at the contour, so the entire visible stroke is inside. The content uses the same path by default. Place outer effects on the wrapper. SSR uses ordinary rounded corners until measurement. SVG clipping handles browsers without CSS path support. No exact platform match is implied.

Bundled figma-squircle 1.1.0 notice

MIT License

Copyright (c) 2021 Tien Pham

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

### Experimental corner geometry

Enable Corner Geometry in Config. Set curvature in the range −4 to 4, or choose Notch or Square. The optional normalization compensates diagonal depth for moderate convex curves. The semantics and stored radius stay intact. Use Geometry in the recipe inspector for a local override. Reset returns to the inherited setting.

The Foundation setting and theme geometry accept `cornerGeometry: { enabled: true, curvature: 2, normalizeRadius: true }`. ProductDS can supply a sparse configuration patch. Explicit Shape contours retain their SVG path. Native enhancement requires support for the selected superellipse. Unsupported engines retain the original radius. Inspect corners.json and corners.css in enabled web recipe exports. Experimental, disabled by default and outside the frozen semantic vocabulary.

### Motion patterns

In a component’s Motion tab, choose Timeline, pick a trigger and assign a pattern to an anatomy row. Use Pattern library to derive a reusable pattern, adjust the shared or independent stops and save it. A group shares progress and easing. Extract a property to give it independent timing. Grouping requires matching stops and segment timings. Preview time is transient.

Use the compiler's `editor/workbench/motion/patterns` exports to resolve or compile a pattern and inspect the resulting timeline. Parameter values use token paths or references such as `$amount`, `previous` and `next`. The ProductDS motion library owns derived patterns. Component timelines reference them by ID. The agent document includes assignments and serializable easing definitions. The legacy Rules view retains button feedback compatibility.

Bundled motion-utils notice

The MIT License (MIT)

Copyright (c) 2024 [Motion](https://motion.dev) B.V.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

### Local navigation

Use a Router with a scoped definition and place RouteTrigger around a single control. Bind its click, submit or model update to an action. A controlled model reads the active route from that provider. The nearest router handles local actions. Parent and named ancestor scopes are explicit. A URL adapter can dispatch the same actions. No browser history is required.

PageTransition with routerScope="local" exposes the active route through routeOutlet. Route IDs identify navigation entries, view IDs address parts or declared slots. Page and Sheet registrations retain their screen identity. The ordered route list drives next and previous. Back and forward follow successful history entries. Route-specific settings take precedence over replace, spatial direction and the default strategy, in that order. The dominant absolute displacement wins, with ties resolved in X, Y, depth order. Logical positions remain independent of editor zoom and placement.

In Studio use Page Transition → Composition to add views and inspect positions, Motion → Timeline to select incoming and outgoing patterns, and Preview to exercise bindings. The map can be restyled independently of serialized coordinates. A new navigation settles previous outlet animations. Reduced motion switches immediately. The original direction-based adapter remains available without a router scope.

### SpatialLayer

Spatial Foundation v1 is opt-in. Use spatialTokens(profile, product, used) to project the necessary paths without changing the active platform profile. SpatialLayer accepts a spatial object and optional tokens. Numeric length values are pixels, rotations degrees and scale factors unitless. The resolver composes translate3d, X/Y/Z rotation and scale3d in order. Identity adds no transform. Named tokens and aliases can be inherited through motionLibrary.spatial. Spatial depth is independent of stacking order and elevation.

A parent perspective projects children. Use preserve-3d across intermediate layers and put filtered or masked treatments inside the transformed wrapper. Opacity, clipping, filters and isolation may flatten descendants. A portal starts a different projection context. Keep focus, inert content and dismissal with the Sheet or Dialog. Use the Studio Spatial inspector to test linked scale, flat editing, nested projection, sheet gestures and reduced motion. Flat is a transient preview. The compositor uses the existing pattern timeline with one clock per target group.

### Vector animation and icon assets

The Lucide catalog uses the pinned Vue module. Enable lucide and optionally lucideAnimated to assign assets in the Icon picker. The two verified motion mappings are Heart and ArrowRight. The SVG adapter preserves the upstream paths and uses transform-based pulses instead of a React runtime. Other entries are available as static icons. Use module://lucide/heart with a registered Vue library or module://lucideAnimated/heart for its animated counterpart. Source changes keep the Icon's semantic color and dimensions.

Import licensed vector animations under Assets → Animations. The registry retains the original data behind assets://animation-… IDs. The safe subset supports precompositions, solid, null and shape layers, named markers and packaged themes. Expressions, external resources, fonts, embedded images, state machines, unsupported layers and archives exceeding the size or entry budget are rejected. The playback library license does not grant rights to imported artwork.

Provide a local asset lookup via the alma:animation injection key. Lottie exposes play, pause, stop, restart and normalized seek. A motion-controlled player suspends its own clock. The selected frame range uses the animation's local frame coordinates regardless of playback direction. Exposed color slots accept CSS custom property references. Fixed colors are preserved. The Vue adapter lazily loads the local WebAssembly module and disposes each player independently. A Content Security Policy that disallows WebAssembly must remain intact.

### Additional asset and runtime notices

The following notices cover @lucide/vue 1.94.0, the adapted pqoqubbw/icons paths and timing at c7324af9a2c391b3f9e99694ba6e2b9650603e44, @lottiefiles/dotlottie-web 0.85.0 and fflate 0.8.4.

```text
ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

---

The following Lucide icons are derived from the Feather project:

airplay, alert-circle, alert-octagon, alert-triangle, aperture, arrow-down-circle, arrow-down-left, arrow-down-right, arrow-down, arrow-left-circle, arrow-left, arrow-right-circle, arrow-right, arrow-up-circle, arrow-up-left, arrow-up-right, arrow-up, at-sign, calendar, cast, check, chevron-down, chevron-left, chevron-right, chevron-up, chevrons-down, chevrons-left, chevrons-right, chevrons-up, circle, clipboard, clock, code, columns, command, compass, corner-down-left, corner-down-right, corner-left-down, corner-left-up, corner-right-down, corner-right-up, corner-up-left, corner-up-right, crosshair, database, divide-circle, divide-square, dollar-sign, download, external-link, feather, frown, hash, headphones, help-circle, info, italic, key, layout, life-buoy, link-2, link, loader, lock, log-in, log-out, maximize, meh, minimize, minimize-2, minus-circle, minus-square, minus, monitor, moon, more-horizontal, more-vertical, move, music, navigation-2, navigation, octagon, pause-circle, percent, plus-circle, plus-square, plus, power, radio, rss, search, server, share, shopping-bag, sidebar, smartphone, smile, square, table-2, tablet, target, terminal, trash-2, trash, triangle, tv, type, upload, x-circle, x-octagon, x-square, x, zoom-in, zoom-out

The MIT License (MIT) (for the icons listed above)

Copyright (c) 2013-present Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

```

```text
MIT License

Copyright (c) 2024-2026 pqoqubbw

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

```

```text
MIT License

Copyright (c) 2023 LottieFiles.com

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
documentation files (the "Software"), to deal in the Software without restriction, including without limitation the
rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit
persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the
Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

```

```text
MIT License

Copyright (c) 2026 Arjun Barrett

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
