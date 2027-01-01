# Alma CLI and portable projects

The local distribution contains two Node executables in `@alma-tokens/cli@0.0.0`. Use `alma` for all commands. `create-alma-project` calls the same initializer as `alma init`. This is a private test distribution. The repository copy contains the workspace API and launchers. The executable compiler adapter is assembled separately with the selected Vue delivery profile. There is no public registry installer.

Use Node 22.18 or later and pnpm 10.34.10. Obtain both approved local tarballs. In a separate directory with a package.json pinning that pnpm version, run

```sh
pnpm add --offline --ignore-scripts /path/to/alma-tokens-cli-0.0.0.tgz /path/to/alma-tokens-alma-ui-1.0.0.tgz vue@3.5.48
pnpm exec alma --version
pnpm exec create-alma-project my-design --name Shop --product Storefront --non-interactive
pnpm exec alma inspect my-design --json
pnpm exec alma validate my-design
```

The package manager and third-party dependencies must already be cached for offline installation. A first install on an empty machine requires approved registry access or a supplied cache. After installation, project commands operate locally. They require neither accounts nor a running editor. Never install an untrusted toolchain in the project directory.

## Create and build

Use `alma init my-design --interactive` to choose project and product names, template, Core revision, platform and compatible Foundation profile. Return accepts the default. Without prompts, the directory name and Product are the default names. This build supports `--template alma-default --core-revision 53` with Classic, alma-ui 1.0.0 and Vue 3.5.48. Choose a supported platform with `--platform desktop`, `--platform web`, `--platform mobile` or `--platform hmi`. Omit `--foundation` for the linked profile. Inspect reports the selected platform separately from the output target. Mobile uses the ios Foundation and HMI uses hmi. Both target Web. These profiles describe constraints for Vue output. They do not imply testing on a physical mobile device or kiosk. Unsupported combinations fail. The compiler version is 0.1.0. Projects keep their concrete pins across tool updates. Use an explicit reviewed upgrade for new revisions.

Use `--build` to compile at creation and `--example` with it to add a minimal independent Vue consumer. This also packs the local compiled UIKit with npm. Only `--install` asks pnpm to install the example dependencies, offline with lifecycle scripts disabled. Run `pnpm --dir my-design/example build` after installation. Reinstall the example after changing a locally installed package. No application router or backend is generated.

Copy the ProductDS UUID from the inspect output into PRODUCT. Each build selects exactly one ProductDS.

```sh
pnpm exec alma build my-design --product "$PRODUCT" --dom safe
pnpm exec alma export my-design --product "$PRODUCT" --format dtcg
pnpm exec alma export my-design --product "$PRODUCT" --format extended
pnpm exec alma diff old.tokens.json new.tokens.json --json
```

The default safe mode retains observable DOM boundaries. Use `--dom off` for comparison. The compiler validates the production target, emits TypeScript, Vue entries, CSS, token documents and dependency evidence under `packages/<uuid>`, then runs a local type check before installation. Unsupported patterns fail. The example uses the compiled UIKit subset. Full authoring capabilities depend on the editor.

Export rebuilds the same managed package. Standard DTCG is the default. Extended documents include the identities required by semantic diff. Copy the chosen files from `tokens/` outside the managed directory before the next export. Compare two extended documents for matching Core, profile and context.

## Safety and recovery

Choose a new or empty directory under an existing parent. Creation stages a sibling directory and publishes it by rename. If a process is forcibly killed, review any abandoned `.alma-init-*` directory before cleanup. Never treat a staging directory as the chosen project. Keep the [entire portable folder](project-folders.md) together.

Save pending authoring changes first. The CLI reads committed disk snapshots. Unsaved UI state is invisible and the CLI never saves changes to existing project source. The editor and build tool serialize final writes using a short local writer lock and check the source stamp again. A live writer, external change, altered generated file or unmanaged package prevents replacement. Stop the competing operation and inspect the project before retrying. Recognized previous packages remain under `packages/.previous-*`. Keep manual files outside managed packages. This protocol covers cooperating local processes on one machine.

Use `--json` for a structured result including diagnostics. A successful command exits with 0. Invalid or failed operations return 1. Interruption by SIGINT normally returns 130. Use `--non-interactive` in automation. No Git operations, publishing or automatic project migrations are performed.

## Future distribution

A future `pnpm create alma-project@<approved-version>` would require a separately approved starter package name, registry ownership, distribution rights, a supported build matrix and publication. Today both commands come from the same local CLI archive.
