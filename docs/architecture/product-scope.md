# Product scope

**Stable Composition — Faceted Presentation — Contextual Resolution.**

Alma targets application workspaces, developer tools, dashboards, administrative applications and embedded Web interfaces. Tauri 2 is the primary application host. The same Vue 3 runtime and Ark UI primitives serve the browser and system WebViews. A team can use the headless compiler and independent token exports in other stacks.

## Ownership

Core defines identities, relationships, constraints, composition and resolution. Keep framework, browser, filesystem and host dependencies outside pure Core. ProductDS selects a pinned Core revision and supplies local configuration. Preserve revision-specific token names, Theme Contract Parity and explicit intent availability. Reset removes an override and restores inheritance.

Vue supplies component behavior. The Web adapter and optional `createAlmaTauri` adapter supply runtime context. Virtual editor dimensions are preview inputs. Keep OS, host, input capabilities, Foundation profile, density, appearance and measured context independent. For example, a desktop application may have both a keyboard and a touch screen.

Use the shared responsive resolver for window and container width and height rules, including above, below and between conditions. CSS media and container queries can express independent declarations. Keep rules with dependencies in the shared runtime and reuse measurement infrastructure. Simulated devices stay outside the production composition.

DTCG is the primary token interchange format. Consumers can also use CSS, SCSS, TypeScript and JSON. Supply recipes, component and behavior contracts, ProductDS definitions, responsive patterns and documentation separately from ordinary token leaves.

## Token authoring without components

For a new Core 53 project, call `initialize({ revision: latestCoreRevision, starter: 'empty' })` to start with foundations, typography and density settings and an empty Themes tree. Use `starter: 'tokens'` to include the editable Classic preset. Both choices persist `components.consumerScope` as `'disconnected'`. They require no component library, component recipes or ProductDS. Omitting the starter preserves the connected defaults, even when the enabled component list is empty.

Reopen a saved project with its draft alone. A starter cannot replace a draft. The compiler checks active references in both scopes and rejects disconnected projects with active consumers. Use `webFiles(registry, options)` for the default token package. Explicit component output requires a connected project.

## Meta colors and archetype channels

A Meta color belongs to the project. Its display label can change independently of its public key. An unbound custom role stays in the editable configuration until the author supplies a source. The compiler emits only bound roles. Use `reviewMetaEdit` for structural edits and `commitPaintChange` to apply the returned plan to the same unchanged input. Changing a public key requires reviewing references in external clients separately.

Use `selectionTargets` and `selectionSources` to inspect a single archetype and appearance. Submit explicit coordinates to `reviewColorSelection`. The chosen reference stays in the existing appearance or channel binding. Its selection records the source kind and stable identity, owner and target. A newly declared channel without a binding produces no paint. An existing standalone token still requires a value. Removing a selection can either retain an authored binding or remove its contribution after reviewing dependents. Include the intended appearance IDs when exporting a scoped result.

## Surface paint in Core 53

Use `latestCoreRevision` from `@alma-tokens/compiler` for new projects. Keep archived documents and exported inventories intact. A draft with a different revision is rejected before normalization.

CardSurface and ItemSurface have Low and High emphasis alongside the scalar Border. InputSurface retains Border Contrast and has Low, Medium and High emphasis. ControlSurface has those three levels plus a separately editable Border Separator for compound actions. The default separator follows the foreground of its own state. The outer stroke, focus ring and standalone content separators remain separate.

Supply the archived registry tokens and a scope containing the configuration and affected products to `reviewSurfaceRetirement(scope, tokens)`. Inspect the returned identities, public paths, values and locations. Keep the original pinned if a use is opaque or a destination is missing. On a separate current working copy, review again and call `applySurfaceDecisions(copy, tokens, review, decisions)` with explicit replacements keyed by source ID. A local value needs an unoccupied writable Border. The operation returns a detached candidate only after validating the current exports. Discarding that result cancels the change.

## Theme and appearance ownership

A theme groups appearances by stable owner ID. The appearance ID selects values, bindings and optional contributions. Changing a label has no effect on a public token path. The shared archetype, element, facet and channel definitions remain in the theme contract. An appearance and its optional Default section both edit that contract.

The appearance axis accepts an optional owner, a list of sections and local module settings. An omitted section list preserves the legacy navigation projection. An explicit empty list has no child sections. The presence of Default, Modules or Extends never implies another section. Navigation does not populate missing fields or change export selection.

Shared module definitions supply defaults. Local settings and role overrides take precedence for the owning appearance. Disabling an assignment retains its settings. Removing it records an explicit exclusion after checking dependent extensions. Module roles with partial membership are emitted only in their active DTCG contexts. Nested CSS boundaries reset missing variables to prevent inheritance from an enclosing appearance. The selected TypeScript values follow the same resolved package.

An extension with an appearance ID is visible only in that scope. Existing global definitions remain shared. Resolve the parent chain before applying the nearest override. Reset exposes the current inherited value. Product overrides remain downstream of this resolution.

### Opening existing projects

The existing axis IDs and bindings remain valid. Legacy paired appearances use the original grouping until an explicit owner is authored. No conversion or writeback is required on open. The editor projects the former Default-first path onto the appropriate appearance without moving tokens. An invalid owner, child section list or incompatible extension source is rejected without modifying the saved input.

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

Local ProductDS settings inherit from their pinned Core.

Alma separates platform-independent definitions from runtime implementation. Vue is the reference implementation.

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

## Agent boundary

Stable IDs, typed properties, provenance, constraints and diagnostics let tools inspect a design system without reconstructing components from screenshots. The following model describes a design goal. Current approved edits cover only the controls documented in [Studio workflows](../editor/workflows.md#desktop-and-codex).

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

## Compatibility and open work

| Target | Runtime | Evidence and limits |
| --- | --- | --- |
| Browser | Web adapter | Local production Chromium tests. Verify other engines separately. |
| macOS | Tauri 2 with WKWebView | Local app launch and IPC readiness. Native menus, file dialogs and signed distribution require manual verification. |
| Windows | WebView2 | Untested. Agent execution requires safe process tree cancellation. |
| Linux | WebKitGTK | Untested on a native Linux desktop. |
| iOS and Android | WKWebView and Android System WebView | Application targets only. Mobile profiles describe environment constraints. |

A Foundation profile supplies calibration. It cannot certify a runtime. Check minimum touch targets, states, keyboard and gesture behavior, safe areas, navigation, text calibration and system appearance on each device. Validate CSS variables, relative colors, OKLCH, scope, container queries, logical properties, dynamic viewport units, WebGL, backdrop filters, reduced motion and assistive technology in the actual WebView.

Studio still depends on a separate checkout. Its landing page shares Vue components and styling with the Shell and currently requires source edits for page composition. Desktop file integration and optional agent processes stay private to Studio. Keep Web builds usable without local processes or native permissions.

Native SwiftUI, UIKit and Jetpack Compose renderers, per-OS component libraries, general website builders, games and immersive engines are outside the product scope.
