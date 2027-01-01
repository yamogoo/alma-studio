# Manual token exchange

Save the project to preserve local identities, history, generator ownership and assignments.
Editable Alma DTCG carries the authored token document under the reserved Alma extension.
Strict DTCG projects the selected context, preserves vendor metadata and empty public groups and omits private authoring identities. A new import assigns fresh IDs.

Use core.tokens v1 to seed another project with organization, token values, references, token descriptions, axes and explicit overrides. Generated outputs become ordinary editable values. Group descriptions, group types, empty public groups, deprecation and vendor extensions cannot be represented in v1. Export lists unsupported paths and stops before download. Keep the project or use editable Alma DTCG when that happens.

## Local TypeScript consumer

Use the directory printed by `node scripts/verify-token-consumer.mjs` as a standalone example. Its `package.json` pins the compiler and five dependencies to sibling archives with local overrides. Copy the manifest, lockfile, archives and `authoring.ts` together to an empty directory outside any workspace. With Node.js 22.18+ and pnpm 10.34.10 run

```sh
pnpm install --frozen-lockfile
pnpm exec tsc --strict --target ES2022 --module NodeNext --moduleResolution NodeNext --outDir node authoring.ts
node node/authoring.js
```

Use the four documented entries in applications. Deep paths such as `editor/tokenProject` and `editor/dtcg/types` support existing internal integrations. They resolve to built ESM and declarations. The root includes starter presets. The specialized entries use the standalone catalog.

### Recover from a refused operation

- A layer organizes tokens inside one project document. To retain an incoming root `$description`, call `stageTokenImport` on a separate `blankProject(false)` and verify the description in the strict export.
- If an incoming `accent` overlaps the destination, review the public paths or keep the source in another Blank. Never overwrite a token based on its display label.
- If `font.$value.letterSpacing` and `font-letter-spacing` both generate `--font-letter-spacing`, keep the previous CSS file. Rename the separate token to `tracking` with a reviewed path edit and regenerate. Strict DTCG remains available.
- A preview belongs to the configuration that produced it. After another edit, discard the stale plan and run Preview again on the latest saved state before applying.

### Review a portable import

`previewTokenImport(project, raw, {layer: 'Incoming'})` compares public paths and proposes additions. A shared group requires explicit consent. Inspect `shared`, `protectedPaths`, `additions` and `conflicts`. Recalculate with `merge: true` for compatible additions. Matching organizational groups in the selected container keep their IDs. A token at the same path, a token/group mismatch, incompatible inherited type or unresolved metadata prevents Apply. Cancel or use a separate Blank for an independent document.

To assign levels, include an explicit mapping such as `layers: {palette: 'primitive', roles: 'semantic', controls: 'component'}`. Use exact public group paths. A nested selection overrides its parent. Unassigned tokens retain the neutral primitive default. A lower level cannot depend on a higher one. Review the proposed counts and any edge errors before calling `preview.plan.apply(currentProject)`. Only a ready preview supplies a plan. Apply once to the same project, and repeat Preview after any edit or project switch.
