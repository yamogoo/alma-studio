# Alma

**Alma is an AI-native design system engineering platform for Tauri 2 and Vue.**

**Stable Composition — Faceted Presentation — Contextual Resolution.**

Define a component once, vary its presentation through facets and resolve its properties against the active theme, state and layout. Trace a value back to its source, check contrast and export the system for use in an application.

## Architecture

- **Core** generates tokens, resolves semantic references and validates typed component contracts. Use the headless compiler to export DTCG, CSS, SCSS, TypeScript and JSON.
- **ProductDS** pins a Core revision and adds local configuration, compositions and responsive rules.
- **Vue 3, TypeScript and Ark UI** provide the reference runtime for Web and Tauri 2. Independent token consumers need no UI framework.
- **Alma Studio** is a separate private editor. Its desktop host supports local projects and optional Codex sessions. Applying a proposed edit requires explicit approval.

## Quick start

Use Node.js 22.18+ and pnpm 10.34.10 in the public checkout.

```sh
pnpm install --frozen-lockfile
pnpm --filter @alma-tokens/compiler... build
pnpm storybook
```

Try the [headless compilation example](docs/tokens/themes.md#headless-compilation) or follow the [workspace instructions](docs/development/workspace.md) for Studio.

## Development status

Alma is under active development. Local checks cover Chromium and macOS desktop startup. Windows, Linux, iOS and Android are targets awaiting native verification. See [product scope and platform limits](docs/architecture/product-scope.md#compatibility-and-open-work).

## Guides

- [Themes, migration and geometry](docs/tokens/themes.md) · [Recipe CSS compilation](docs/architecture/recipe-css-compilation.md)
- [Studio workflows and Codex](docs/editor/workflows.md) · [Responsive sizing](docs/responsive/context.md)
- [Surfaces, shape and motion](docs/runtime/presentation.md) · [Asset and runtime notices](docs/runtime/notices.md)
