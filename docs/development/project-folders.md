# Offline project folders

Select an empty directory to initialize a workspace. The root file `alma.project.json` contains workspace version 1, the existing project envelope, metadata and ID, editor settings, revision list, ProductDS IDs and relative file descriptors. A descriptor contains a relative path and a SHA-256 digest. File names describe content. Project, revision, product, token and document identity is independent of file names.

| Location | Role |
|---|---|
| `source/core/` | Current complete authoring config, including enabled and dormant inputs |
| `source/products/<id>/` | Product name, current Core dependency, sparse product settings and optional authoring documents |
| `source/revisions/` | Immutable Core and product snapshots, indexed by existing snapshot references |
| `source/sheets/` | Individually saved working sheets with their own IDs |
| `source/assets/` | Encoded asset values, shared by all snapshots in this project |

A digest in an asset descriptor covers the decoded string. Other digests cover the stored UTF-8 bytes. The manifest references current working files and immutable versions separately. Never prune the authoring Core to match a generated package. Package output, preview stores, validation results, machine paths, session credentials and user preferences do not serve as canonical source. Workspace files can contain private project data. Back up the entire folder for personal recovery.

## Node API

From the checkout root with a current Node runtime, inspect a project without starting any app service.

```js
import { realpathSync } from 'node:fs'
import { readWorkspace } from './packages/cli/workspace.mjs'

const { document, stamp } = readWorkspace(realpathSync(process.argv[2]))
console.log(document.project.name, document.project.revision, stamp)
```

`initializeWorkspace` requires a validated project document with at least one pinned product. A private staging directory collects the initial files. A pending manifest inside the published source directory permits explicit recovery via `recoverWorkspace` if initialization stops before the final rename. A staging directory left by abrupt termination before publication contains no active manifest. Inspect its contents before deciding whether to retain or discard it. Choose an empty directory for a fresh attempt.

For an approved edit, validate the candidate with the compiler and project history checks. Use `planWorkspace` and `commitWorkspace` with the observed stamp and a single authorized writer. The storage layer checks relative references, known file categories, IDs, pins, hashes, symlinks and size limits. It does not infer token semantics or grant host permissions. The writer creates only new content, then rechecks the current source and switches the manifest by rename. Unreferenced files are retained for recovery. Avoid concurrent manual edits while committing. A digest comparison cannot provide an operating system lock against an unrelated writer.

Move the whole folder, including its manifest, to relocate a project. A second live copy needs a fresh project ID. Never use an absolute path to identify a product. To inspect an external edit use the authorized project workflow. A changed working file requires explicit reload and validation. A broken revision, missing asset or modified immutable snapshot requires recovery from a valid backup.
