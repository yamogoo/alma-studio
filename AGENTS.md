# Alma Tokens

This is a web application and a collection of independently consumable token generators. Figma plugins, their APIs, manifests and build pipelines do not belong here.

## Architecture

- Reusable, framework-agnostic calculations live in `generators/{colors,foundations,typography,md3}`. Each exports a public API, an ESM bundle and standalone declarations. Never import Vue, Pinia, app code or filesystem APIs into a generator.
- `generators/foundations` is the single source of Foundation generation. Do not duplicate it under `packages/core` or restore a separate FSG implementation.
- `packages/ds-vue` is the active Vue DS. Keep contracts and styles inside this package and its CSS profile in `packages/tokens/css/alma.css`. Keep product-specific packages and `ds-vue-legacy` separate from the active DS and app.
- `packages/.ds-vue-legacy` is an optional local archive outside the workspace. Its SCSS recipes remain in `packages/tokens`. Add new components and stories only to the active DS.
- UI and browser persistence belong to `apps/alma-tokens-builder`. Shared UI and serializers belong to `packages/`.
- Alma owns token identities and relationships, not component implementations or runtime behavior. Consumers remain framework and platform independent.
- Semantic/Core identities are stable across Foundation profiles. Primitive vocabularies and values are profile-local; changes require versioning at the affected boundary.
- Preserve authored values, user-owned namespaces and opaque custom metadata. Configuration selects a versioned profile; it must not accidentally change the schema.
- Current semantic Core is 44, editable config 49. Surface prominence is low/medium/high, based on Low; Control XL is owner-local. Do not alter those contracts as incidental cleanup.
- MD3 color calculations use external Material Color Utilities. Bind imported tokens explicitly; do not infer new semantics for custom tokens.
- Components and their exports use descriptive names without CSG/FSG/TE/TB/Ds prefixes.
- Recipe geometry uses an explicit size axis from the outset (`size.md` when there is one size). Keep `base` for properties independent of size, so adding another size preserves existing token paths.
- Use the boolean `disabled` prop consistently for inactive component presentation and behavior, including Message, Text and Icon. Do not expose `muted` as a prop or tone value; internal subdued color roles may retain that name.
- Use camelCase for token source filenames and for files in the Builder's `src`, `scripts` and `tests` directories. Use PascalCase for Vue components. Preserve standard config filenames, test suffixes and the leading underscore of Sass partials.
- Runtime theme colors belong to `runtime/theme/light.scss` and `dark.scss`. Reuse their semantic roles directly; do not add a separate legacy theme or compatibility color aliases.

## Documentation and checks

Keep usage documentation in the root `README.md`. Retain necessary license notices and tool instructions. Do not add audit histories or duplicate package guides.

Run the checks relevant to a change. Generator distribution changes require `pnpm verify:generators`; web changes require a production build and browser verification. Do not mask failing checks.

## graphify

The knowledge graph lives in `graphify-out/`. If `graphify-out/graph.json` exists, run `graphify query "<question>"` before the first raw search or source read for a codebase question. Prefer scoped query/path/explain results. Read source files located by the graph or previous reads. If a wiki index exists, use it for broad navigation.

When Graphify is installed, run `graphify update .` after source changes. Rebuild after moving or deleting packages to refresh source paths. Generated graph files and local Codex Graphify settings are ignored by Git.
