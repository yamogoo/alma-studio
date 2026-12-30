# React UIKit source review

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
