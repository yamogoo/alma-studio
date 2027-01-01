# Alma

**Alma is an AI-native design system engineering platform for Tauri 2 and Vue.**

**Stable Composition — Faceted Presentation — Contextual Resolution.**

Define a component once, vary its presentation through facets and resolve its properties against the active theme, state and layout. Trace a value back to its source, check contrast and export the system for use in an application.

## Architecture

- **Core** generates tokens, resolves semantic references and validates typed component contracts. Use the headless compiler to export DTCG, CSS, SCSS, TypeScript and JSON.
- **ProductDS** pins a Core revision and adds local configuration, compositions and responsive rules.
- **Vue 3, TypeScript and Ark UI** in private Studio provide the reference runtime for Web and Tauri 2. Independent token consumers need no UI framework.
- **Alma Studio** is a separate private editor. Its desktop host supports local projects and optional Codex sessions. Applying a proposed edit requires explicit approval.

## Quick start

[Open and inspect a portable project folder](docs/development/project-folders.md).

Use Node.js 22.18+ and pnpm 10.34.10 in the public checkout.

```sh
pnpm install --frozen-lockfile
pnpm --filter @alma-tokens/compiler... build
node scripts/check-boundaries.mjs
```

Use [the local CLI](docs/development/terminal.md) to create and build a portable project. Try the [headless compilation example](docs/tokens/themes.md#headless-compilation) or [export and transfer tokens](docs/development/token-delivery.md). For Studio, follow the [workspace instructions](docs/development/workspace.md).

### First token export

Choose a named import from the entry that owns your input.

| Entry | Import | Start with |
|---|---|---|
| `@alma-tokens/compiler/authoring` | `blankProject` | No configuration. Create a Blank project and edit authored values. |
| `@alma-tokens/compiler/tokens` | `tokenRegistry` | An existing current configuration for headless output. |
| `@alma-tokens/compiler/scales` | `generateScale` | A provider and explicit mode, inputs and parameters. |
| `@alma-tokens/compiler` | `initialize` | Starter options such as `{}` for a complete project. |

These packages are local. After the quick start, run the following command to pack the dependencies, install the archives in a fresh ESM project and run [the Blank example](scripts/first-export.ts).

```sh
node scripts/verify-token-consumer.mjs
```

In the printed consumer directory, run the example again with `node node/authoring.js`. It saves and reopens the project after each edit. Strict DTCG retains `"{step}"`. CSS prints `--inset: 8px;` and then `--inset: 12px;`. See [local installation and troubleshooting](docs/tokens/exchange.md#local-typescript-consumer).

### Composing a sidebar

Use the UIKit Sidebar, Panel, List and Item families in the component browser. In ProductDS, choose **Add Simple Sidebar**, **Add Grouped Sidebar** or **Add Panel Sidebar**. Each inserts an editable composition. Use Props to compare treatments, insets, density, control separators and arrangement on the same instance.

```vue
<Sidebar inline-size="fill">
  <template #header><ListSectionHeader title="Workspace" /></template>
  <SidebarContainer>
    <Panel>
      <PanelContainer>
        <List>
          <ListStack gap="none">
            <ListItem arrangement="joined">
              <template #leading><ItemControl><Checkbox aria-label="Select project" /></ItemControl></template>
              <ItemContainer><ItemContent><ItemInfo title="Project" /></ItemContent></ItemContainer>
              <template #trailing><ItemControl separated><Button>Open</Button></ItemControl></template>
            </ListItem>
          </ListStack>
        </List>
      </PanelContainer>
    </Panel>
  </SidebarContainer>
</Sidebar>
```

ListItem uses Item and Inline. The leading and trailing slots set the logical side of ItemControl. ListContainer may inset either a ListStack or a row’s ItemContent. Add ListGroup to start a separate group. Joined rows derive their position from visible siblings between headers, separators and group boundaries. Use an explicit position only for standalone previews. Spaced rows retain independent corners. Surface material and treatment propagate only through explicit bindings.

### Updating a shared color at runtime

Use the CSS and `colors.manifest.json` from the same runtime-mode export. Attach to a theme boundary. Vue consumers using compiled ControlSurface channels can use `surfaceButtonRules` with the emitted custom property names, as in [the standalone consumer](packages/alma-ui/tests/seedRuntime.fixture.ts).

```ts
import { createColorRuntime } from '@alma-tokens/colors/runtime'

const live = createColorRuntime({ manifest, target: document.documentElement })
const seedId = manifest.roles.neutral.seedId
live.setSeed(seedId, '#716C80') // all roles currently bound to this seed
live.set('neutral', '#123456') // independent until reset
const saved = { roles: live.getChanges(), seeds: live.getSeedChanges() }
live.reset('neutral') // rejoin the current seed
live.resetSeed(seedId)
live.resetAll()

// Restore into a clean runtime for this manifest.
live.update(saved.roles)
live.updateSeeds(saved.seeds)
live.destroy() // restore previous inline values and priorities
```

`setRoleSeed(role, id)` follows the selected seed's distribution and keeps the original role algorithm unless explicitly overridden. Role patches keep their existing format and the authored seed hex. `get(role)` reads the live value. Seed patches are separate maps of seed IDs to six-digit hex colors. Use `null` in `updateSeeds` to clear individual entries. Each batch validates before writing and notifies subscribers once for the affected roles.

`defineTheme` generates a new theme from authored settings. Live updates change the exported role and alpha stops on attached targets. They preserve the compiled channel references. They cannot repeat compiler contrast correction, so rebuild and validate before adopting a new palette. Version 1 manifests lack sample provenance. Matching-algorithm samples remain pinned, including recovered snapshots that can cover a whole scale. Use the authored project to regenerate such scales. Use the corresponding manifest for each scope with different role bindings.

## Development status

Use [the product branch](docs/development/workspace.md#development-branch) for active development in Core and Studio.

Alma is under active development. Local checks cover Chromium and macOS desktop startup. Windows, Linux, iOS and Android are targets awaiting native verification. See [product scope and platform limits](docs/architecture/product-scope.md#compatibility-and-open-work).

## Validation

After the compiler build, run `node packages/core/compiler/scripts/validate.mjs release` for the current Core preset. To validate a trusted editable configuration, append its JSON path. The validator rejects other or unidentified Core revisions. The report goes to stdout. A blocking finding returns a nonzero exit code. The `live` profile skips packaging. The `production` profile checks the default export context. The `release` profile also replays component CSS and compares all exported contexts.

New Studio projects use Core 47. Use `initialize({revision:47})` to select it explicitly. The default ControlSurface intent `neutral` uses the Action color role. The Neutral color role remains available independently. CardSurface uses Solid, Outline and Transparent. The Item profile supports interaction states. Other standard profiles use Default. Material selects a compatible resource without multiplying color paths. Border emphasis remains independent.

To upgrade a Core 46 project, open **Semantic contracts → Review migration to Core 47**. Inspect the proposed changes before applying them. ComposeCard keeps its former Subtle appearance through local bindings on Solid. Resolve ambiguous Subtle mappings, retired Neutral consumers and explicit Prominence choices on the source revision. Review each ProductDS dependency update separately.

Use `initialize({revision:46})` to reproduce the engineering baseline. Restoring a draft retains its revision. The reviewed 44 to 45 migration still targets 45. Under strict foreground correction, 46 checks the calibrated focus ring and generated Outline borders after State Pattern and opacity resolution. It uses the existing role scale and keeps explicit overrides subject to validation. Theme identifiers and ProductDS pins are unchanged.

In Studio, open **Validation → Run audit** for the current snapshot. Inspect a color pair to see its effective colors. Editable root pairs use the shared token controls. ProductDS and historical views are read-only. Resetting failed overrides requires a reviewed diff. Editing the source invalidates the report.

Coverage is per rule. Recipe samples cover representative configurations. A resolved contrast result cannot establish keyboard, dynamic paint or assistive technology support. Missing required evidence blocks the release profile.

### Release checks and limits

In the private Studio checkout use `pnpm --dir packages/alma-ui exec node tests/readiness.browser.mjs` with Chromium installed to exercise the Inspector tabs, account dialog and control panel. This covers representative keyboard, touch, focus restoration, forced colors and axe checks. Inspect incomplete axe results manually. VoiceOver, NVDA and TalkBack require device checks. These checks cannot certify WCAG compliance.

The adaptive canvas uses reduced detail for distant sections. Forced virtual rendering is experimental and opt-in. It keeps every visible section live and can miss the frame budget at overview scale. The benchmark for 10,000 sections measures spatial queries. It does not establish rendering performance at that scale.

Use the ESM and Vue source entry points with TypeScript installed for Vue SFC type imports. Local tarball checks cover a Button with Vite 6 and Nuxt 4 SSR. Configure Nuxt to transpile the Alma workspace packages. Other components and hydration need separate consumer tests. DTCG carries typed tokens. Keep Alma metadata and the source project for behaviors, constraints and editable compositions. CSS provides rendered values and cannot restore those contracts.

Before redistributing, review [runtime notices](docs/runtime/notices.md) and bundled licenses, including Alma Icons © 2025–2026 [Misha Grebennikov](https://github.com/yamogoo/alma-icons). The installed `alma-icons` 3.16.0 package uses [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Its icons appear in the Vue components. Preserve attribution, license links and modification notices. Commercial distribution requires separate clearance for the artwork or a replacement with suitable rights.

## Guides

- [Original colors and reference scales](docs/tokens/color-scales.md)
- [Themes, migration and geometry](docs/tokens/themes.md) · [Recipe CSS compilation](docs/architecture/recipe-css-compilation.md)
- [Studio workflows and Codex](docs/editor/workflows.md) · [Responsive sizing](docs/responsive/context.md)
- [Surfaces, shape and motion](docs/runtime/presentation.md) · [Asset and runtime notices](docs/runtime/notices.md)
