# Development workspace

## Development branch

Active development takes place on `product`. GitHub opens `main` by default. For a fresh Core checkout use `git clone --branch product https://github.com/yamogoo/alma-tokens.git`. In an existing checkout, check `git status --short --branch` before switching. Use `git switch product` when the local branch already tracks `origin/product`. To set up the branch in a clone that only has `main`, run `git fetch origin product` and `git switch --track origin/product`.

Studio uses its own Git history under `alma-studio-editor/`. If installed, check `git -C alma-studio-editor status --short --branch` separately. Both checkouts should report `product...origin/product`. Each repository has its own commit IDs. Keep staged files and commits within their owning repository.

## Quick start

Requires Node.js 22.18+ and pnpm 10.34.10.

```sh
pnpm install --frozen-lockfile
pnpm build
```

Development commands:

```sh
pnpm typecheck
VITEST_MAX_WORKERS=2 pnpm test
node scripts/check-boundaries.mjs
pnpm verify:generators
node scripts/verify-token-consumer.mjs
```

Run `pnpm analyze:core` and open `.reports/core.html` to explore module sizes with gzip and Brotli estimates. The report uses a separate unminified Vite build of the compiler, tokens and exporters entry points with shared dependencies. The compiler's regular esbuild output remains unchanged.

## Repository

| Directory | Purpose |
| --- | --- |
| `alma-studio-editor/alma-tokens-builder` | Alma Studio |
| `alma-studio-editor/examples` | Application examples |
| `generators/` | Standalone token generators |
| `packages/core/` | Core model, headless compiler and exporters |
| `alma-studio-editor/packages/alma-ui` | Vue design system and runtime |
| `packages/tokens` | Runtime styles and recipes |
| `.specs/` | Local implementation specifications |
| `docs/` | Technical documentation |
| `AGENTS.md` | Agent development instructions |

The public workspace builds without Studio. Run `node scripts/verify-headless.mjs` for an isolated install, compilation, tests and packed token consumer. Keep a populated pnpm cache for the offline consumer. Keep Vitest and Playwright at two workers total and run expensive suites sequentially.

### Token and component consumers

Use `@alma-tokens/compiler/tokens` for standalone work. Its build selects the empty catalog through the package's internal import map. `tokenRegistry` projects the token definitions of a connected project without changing its saved configuration. The packed consumer check compares every token with the full compiler and checks the exported files after a transfer.

For a connected build, pass a trusted `RecipeCatalog` as `readRegistry(config, 'oklch', {recipeCatalog})`. Pass the catalog separately from the editable configuration. An explicit empty catalog contributes no recipes. The full compiler retains the original connected export templates under `editor/compatibility` for calls that omit the catalog. Keep new component definitions, selectors and rule changes in the consuming library. Supply library discovery data as the third argument to `componentRegistry`. Supplying empty coverage prevents the inclusion of historical targets.

### Optional private checkout

Build Core first. From the separate `alma-studio-editor/` root run the following.

```sh
pnpm install --frozen-lockfile
pnpm --dir packages/alma-ui build
pnpm check:boundaries
pnpm dev
```

Studio owns its pnpm lock and references adjacent public packages through local overrides. Use `pnpm storybook` from Studio. The Shell always consumes AlmaUI independently of the project runtime and Figma UIKit settings.

### Vue package name

The Vue implementation lives in `packages/alma-ui`. Import `@alma-tokens/alma-ui` and keep the existing subpaths such as `/theme`, `/runtime` and `/styles.css`. The workspace dependency is `"@alma-tokens/alma-ui": "workspace:*"`. A workspace consumer migrating in stages can forward its old imports with `"@alma-tokens/ds-vue": "workspace:@alma-tokens/alma-ui@*"` until it updates its imports. Keep saved ProductDS base IDs and revisions intact. Changing an import does not adopt a new product release.

### Web and gateway

Run `pnpm build:web` from the Studio root. From the builder directory, run `pnpm landing:build` after building the compiler. Deploy only `landing-dist/` for the gateway. Set `ALMA_WEB_URL` to Web Studio or serve it at `/studio/`. Set `ALMA_LANDING_URL` for canonical and social URLs. Use `ALMA_RELEASE_MANIFEST` for trusted stable installer metadata at build time. An absent release leaves Web Studio accessible and downloads unavailable. Run `pnpm landing:preview` and `pnpm landing:test` to check the page locally.

### Verify the Vue package offline

Build the compiler and Vue styles first. Use a populated pnpm cache and a local Playwright Chromium installation. The package ships Vue single-file components with imported prop types. Include TypeScript alongside the Vue plugin in the consuming application's build dependencies. Set `moduleResolution` to `Bundler` in the application's `tsconfig.json` so imported prop types resolve through package exports.

```sh
pnpm --filter @alma-tokens/alma-ui build
node packages/alma-ui/tests/consumer.browser.mjs
```

The consumer checks pack workspace dependencies into local archives. The Vue check uses a temporary application outside the checkout. It tests a custom component with exported tokens, adds AlmaUI and a scoped icon, then removes both from the application and rebuilds the same component. The checks print the temporary paths for inspection.
