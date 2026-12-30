# Alma Tokens

Alma combines platform-independent Core and token generators with a Vue 3 reference runtime for Tauri 2 and Web. Follow [product scope](docs/architecture/product-scope.md). Figma plugins, their APIs, manifests and build pipelines do not belong here.

## Development branch

Use the long-lived `product` branch tracking `origin/product` for ongoing development. Verify the current branch and working tree in each affected checkout before editing. Commit changes separately in each repository. Keep private Studio files and local execution evidence out of public history. Preserve `main` as the GitHub default. Push only when explicitly authorized. Publishing packages and creating releases require separate approval.

## Architecture

- Keep Tauri optional for Web. Reuse the existing runtime adapters and shared responsive resolver. Platform profiles describe constraints. Report tested hosts separately.
- Keep Desktop Host and agent execution in private Studio. Codex is the sole active adapter for Global Batch 001. Preserve provider authentication, scoped read-only MCP and explicit approval through the shared Command Gateway.

- Reusable, framework-agnostic calculations live in `generators/{colors,foundations,typography,md3}`. Each exports a public API, an ESM bundle and standalone declarations. Never import Vue, Pinia, app code or filesystem APIs into a generator.
- `generators/foundations` is the single source of Foundation generation. Do not duplicate it under `packages/core` or restore a separate FSG implementation.
- `packages/alma-ui` is the active Vue DS. Keep contracts and styles inside this package and its CSS profile in `packages/tokens/css/alma.css`. Keep product-specific packages and `ds-vue-legacy` separate from the active DS and app.
- `packages/.ds-vue-legacy` is an optional local archive outside the workspace. Its SCSS recipes remain in `packages/tokens`. Add new components and stories only to the active DS.
- UI and browser persistence belong to `apps/alma-tokens-builder`. Shared UI and serializers belong to `packages/`.
- Alma owns token identities and relationships, not component implementations or runtime behavior. Consumers remain framework and platform independent.
- Semantic/Core identities are stable across Foundation profiles. Primitive vocabularies and values are profile-local; changes require versioning at the affected boundary.
- Preserve authored values, user-owned namespaces and opaque custom metadata. Configuration selects a versioned profile; it must not accidentally change the schema.
- Follow [Latest Core Only](.specs/master-prompts/CORE-LATEST-ONLY.md) and [the verification strategy](.specs/master-prompts/TESTING-STRATEGY.md). Use the canonical latestCoreRevision. Keep earlier data, pins and evidence intact. Refuse incompatible inputs before writes. Maintain the owner-local Control XL contract and respect each current owner's prominence levels.
- MD3 color calculations use external Material Color Utilities. Bind imported tokens explicitly; do not infer new semantics for custom tokens.
- Components and their exports use descriptive names without CSG/FSG/TE/TB/Ds prefixes.
- Recipe geometry uses an explicit size axis from the outset (`size.md` when there is one size). Keep `base` for properties independent of size, so adding another size preserves existing token paths.
- Use the boolean `disabled` prop consistently for inactive component presentation and behavior, including Message, Text and Icon. Do not expose `muted` as a prop or tone value; internal subdued color roles may retain that name.
- Use camelCase for token source filenames and for files in the Builder's `src`, `scripts` and `tests` directories. Use PascalCase for Vue components. Preserve standard config filenames, test suffixes and the leading underscore of Sass partials.
- Runtime theme colors belong to `runtime/theme/light.scss` and `dark.scss`. Reuse their semantic roles directly; do not add a separate legacy theme or compatibility color aliases.

## Documentation and checks

Keep quick start and usage links in the root `README.md`. Put detailed instructions under `docs/`. Retain necessary license notices and tool instructions. Do not add audit histories or duplicate package guides.

Run the checks relevant to a change. Generator distribution changes require `pnpm verify:generators`; web changes require a production build and browser verification. Do not mask failing checks.

## graphify

The knowledge graph lives in `graphify-out/`. If `graphify-out/graph.json` exists, run `graphify query "<question>"` before the first raw search or source read for a codebase question. Prefer scoped query/path/explain results. Read source files located by the graph or previous reads. If a wiki index exists, use it for broad navigation.

When Graphify is installed, run `graphify update .` after source changes. Rebuild after moving or deleting packages to refresh source paths. Generated graph files and local Codex Graphify settings are ignored by Git.

## Specification-Driven Development

The `specs/` directory contains version-controlled implementation specifications, architectural requirements and development tasks.

### Specification workflow

- Read `.specs/README.md`, the linked master prompts and the active batch queue before starting specification-driven work.
- Follow the implementation order and dependency requirements defined in the specification queue.
- Read the complete target specification and its explicitly referenced dependencies before implementation.
- Do not implement unrelated specifications unless they are required dependencies or explicitly requested.
- Treat acceptance criteria, scope restrictions and architectural constraints as implementation requirements.
- Do not expand the scope of a specification without explicit approval.
- Deferred specifications are excluded from the active implementation scope.

### Architecture and source of truth

- Preserve the architectural ownership boundaries defined by the project.
- Reuse existing schemas, registries, resolvers, contracts and runtime infrastructure.
- Do not introduce parallel implementations of existing subsystems.
- Treat illustrative APIs and pseudocode in specifications as conceptual unless explicitly declared canonical.
- Resolve implementation details against the actual repository architecture.
- Do not silently modify stable semantic contracts to simplify implementation.
- If a specification conflicts with an established contract, a later architectural decision or another active specification, report the conflict before introducing a breaking change.
- Do not assume that a higher specification number automatically supersedes an earlier architectural contract.

### Specification lifecycle

Maintain the following specification states:

- `pending` — approved and awaiting implementation.
- `in-progress` — implementation has started.
- `blocked` — implementation requires a dependency or architectural decision.
- `completed` — implementation and required verification are complete.
- `deferred` — intentionally excluded from the current scope.
- `superseded` — replaced by a subsequent specification.

Do not mark a specification as completed solely because source code has been generated.

Completion requires implementation, relevant tests, acceptance criteria verification and documentation updates where applicable.

Preserve completed and superseded specifications for architectural traceability.

### Specification format

All specifications must:

- Use English.
- Have a stable identifier and descriptive title.
- Declare priority, status, dependencies and scope.
- Define implementation requirements and architectural restrictions.
- Include explicit acceptance criteria.
- Use canonical Alma terminology and dot-separated token paths.
- Preserve valid code examples and cross-specification references.

Do not renumber existing specifications as incidental cleanup.

### Verification

Before completing a specification:

- Verify all applicable acceptance criteria.
- Run relevant unit, integration, contract and visual regression tests.
- Check compatibility with affected specifications and existing architecture.
- Verify migration behavior where applicable.
- Report incomplete requirements, failed checks and unresolved conflicts.
- Update the specification status and implementation queue.

Specifications describe implementation intent. Canonical schemas and contracts define semantic truth. Source code represents the actual implementation. Tests verify the implemented behavior.

Keep these layers consistent without duplicating their responsibilities.