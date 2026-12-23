
# Alma

**AI-native design system engineering for Tauri 2 and Vue.**

Alma is an open-source platform for building, configuring, validating and exporting cross-platform application design systems from a single declarative core.

Designed for complex applications, developer tools, IDEs, dashboards and AI-native interfaces.

**Desktop-first. Cross-platform. Token-driven.**

## Capabilities

- **Design Tokens** — foundations, typography, color generation, semantic roles and nested themes.
- **Component Contracts** — typed properties, functional anatomy, slots, constraints and composition rules.
- **Facet & State Matrices** — declarative component variants and interaction states.
- **Responsive Matrix** — window- and container-based property overrides and reusable patterns.
- **Product Design Systems** — visual component configuration, inheritance and reusable compositions.
- **Validation** — token integrity, accessibility, dependency tracing and structural diagnostics.
- **Documentation** — generated design system guidelines and live component examples.
- **Export** — DTCG, CSS, SCSS, TypeScript, JSON and machine-readable component contracts.

## Architecture

```text
Alma Studio
    │
    ├── Core
    │   ├── Tokens
    │   ├── Themes
    │   ├── Geometry
    │   ├── Component Contracts
    │   └── Matrices & Patterns
    │
    ├── Product Design Systems
    │
    └── Export
         ├── Design Tokens
         ├── Component Definitions
         ├── Documentation
         └── Vue Runtime
                ├── Tauri 2
                └── Web
```

Alma separates platform-independent design system definitions from their runtime implementation.

The Vue component library is the reference implementation, not a limitation of the underlying token and contract model.

## Target platforms

Tauri 2 is the primary application runtime target.

| Platform | Target |
| --- | --- |
| macOS | Tauri 2 / WKWebView |
| Windows | Tauri 2 / WebView2 |
| Linux | Tauri 2 / WebKitGTK |
| iOS | Tauri 2 / WKWebView |
| Android | Tauri 2 / Android WebView |
| Web | Modern browsers |

Mobile support targets Tauri WebView applications rather than separate SwiftUI or Jetpack Compose implementations.

## AI-native by design

Alma is designed around machine-readable contracts, explicit constraints, deterministic resolution and structured exports.

Its architecture enables AI agents to reason about components, tokens, variants, dependencies and composition rules without relying exclusively on visual interpretation.

MCP integration is part of the project's development roadmap.

## Technology

- Vue 3
- TypeScript
- Ark UI
- CSS / SCSS
- Tauri 2
- DTCG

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

## Repository

| Directory | Purpose |
| --- | --- |
| `apps/alma-tokens-builder` | Alma Studio |
| `apps/examples` | Application examples |
| `generators/` | Standalone token generators |
| `packages/core/` | Core token model and exporters |
| `packages/ds-vue` | Vue design system and runtime |
| `packages/tokens` | Runtime styles and recipes |
| `docs/` | Technical documentation |

## Project status

Alma is under active development.

The current focus is stabilizing the declarative Core, visual design system editor and Tauri 2 integration. Some capabilities are still being implemented, and native host compatibility across all target operating systems is pending validation.

---

**One declarative core. Multiple platforms. Built for humans and AI agents.**
