# Studio workflows

### Studio projects

Studio is a separate checkout under `apps/`. Open **Version history** to name the current revision or create a ProductDS. Use the sidebar to open Core or a product. ProductDS revisions pin an exact Core revision. Review a Core update before applying it. Restoring a revision preserves later history. Versions and embedded assets live in the local project or browser draft. Clearing site data removes that history.

**Settings** groups project platforms, accessibility and appearance alongside device preferences. Find output options in **Export**. **Config** shows inherited values and local edits. Reset a field to resume inheritance. Product JSON containing settings can be imported into a product pinned to the same Core revision.

### Optional Platform guidance

New projects enable Platform by default. Clear **Enable Platform** to start with standalone Geometry. Older projects without this choice keep their previous behavior. Platform stays accessible in Core when guidance is off.

For an existing Core draft, open **Platform** and toggle **Enable Platform**. Review the affected paths, values in each density, dependent recipes and interaction target before applying. **Keep references** preserves aliases. **Copy value** stores the resolved measurement only when all densities agree. Cancel discards the proposal. Apply saves the settings and Geometry changes together. Undo and Redo operate on the whole change.

Standalone builds keep density, appearance, typography and Geometry while omitting the target axis and its checks. The editable project retains the previous profile. When restoring it, review any conflicting Geometry paths. **Keep edits** retains the independent binding for that path. **Restore profile link** restores the prior binding. Existing ProductDS revisions keep their pinned Core.

### Desktop and Codex

With a private Studio checkout and Tauri 2 prerequisites, run `pnpm desktop:dev` in `apps/alma-tokens-builder`. On macOS, `pnpm desktop:build --bundles app` creates a local application. Keep a saved copy of your project before switching machines. A local working copy and a saved file can diverge. Resolve external changes before saving again.

Open **Show AI Agent** in Desktop. Codex is the only active provider. Install a trusted Codex CLI separately, authenticate through the provider and check `codex login status`. Connect in Studio, review the workspace permissions and confirm the native prompt. Requests can send messages and authorized context to the provider and can incur charges. Keep secrets out of prompts. Disconnect to revoke access. The Web demo cannot start local processes.

Ask and Plan return text. Optional read-only MCP shares the selected token query. Edit can propose Card tone, Card border and Layout border contrast on writable Core. Historical revisions and ProductDS remain read-only for agent edits. Review the validated diff and explicitly apply or reject it. The shared Command Gateway checks the current revision and records an approved transaction for undo and redo. Local message persistence is optional. Provider thread resume and arbitrary shell access are unavailable.

Claude Code, Gemini CLI and Qwen Code are deferred to Global Batch 003, task 89. The provider-neutral Agent Adapter Contract is the extension boundary.

### UIKit and composition

In Studio, open **Themes** and expand **Semantic contracts** to review a migration, change intent generation or adjust the action background limit. **Semantic Replacer** previews role references and conflicts before applying a rename or removal. Resolve base and inverse references separately. Use version history to restore a prior revision after further edits.

In UI Kit, browse by function, filter by capability or search by purpose or archetype. Open **Component contract** for the selected component’s anatomy, slots, inheritance and dependencies. `projectUIKit(catalog)` derives the same information from the effective catalog. A category change never changes an ID or enables new children.

Open **Component registry** to inspect logical parts, behavior providers, dependencies and lifecycle. Planned entries have no renderer. The public `componentRegistry(catalog, manifest)` projection accepts the Vue DS component manifest as data. Use `componentImpact` to trace dependencies and consumers. A reference alias never replaces an existing owner's anatomy.

In a composition, select a part and expand **Identity** to set or clear its optional public ID. Names are local to each instance. Addressable screens also require a unique screen ID. Public IDs are independent of internal binding keys and visual facets. Check external callers after renaming.

In Product DS, open **Availability** to review affected definitions and instance paths before excluding a component. Diagnostics replace unavailable previews, including internal dependencies. Re-enable the component to restore them. Resolve every affected path before exporting.

Use **Communication** to declare a shared field on a composition. In **Facets**, bind a compatible property to the field. Enable **Two-way** for a writable model. A provided alias can cross layout boundaries to a typed context consumer. Each instance owns its live values. Use **Event scope** to declare senders and subscribers, then choose the corresponding output in **Interactions**. **Show when** removes the part from the active tree. **Visibility** keeps it mounted. In Interact, open **Communication log** to inspect changes or reset the runtime.

In the component inspector, open **Interactions** on a part to configure pointer hit testing, ordered event guards, listener options and actions. Choose **Instance** for a local override. Use **Interact** to try it. A child with explicit **auto** can receive pointer input beneath a parent with **none**. Keyboard focus stays independent. Use a declared output or a writable boolean state as an action target.

Use **Build inclusion** to select definitions, parts or workspace branches for delivery. Excluding an ancestor keeps each local choice. **Build Preview** shows the effective selection. Download **Build manifest** to inspect excluded IDs, dependencies, assets and diagnostics. The project preserves the editing source, while Product JSON contains only the effective build.

### ProductDS component definitions

Open **Product DS → Components** to work with the effective definitions of a product. Each definition has one canvas section. Adding the same UIKit source again opens its definition. Choose **Create specialization** to derive a separate component. **Pages** preserves authored sheets and their positions. Select a UIKit instance and choose **Create Component from Instance** to derive a definition while keeping the original instance intact.

Use **Component** to inspect the master, composition tree and facets. **Preview** uses temporary inputs. **Add Usage** saves a linked example with its own inputs. Examples can reference other ProductDS definitions. Visibility controls inclusion in documentation. Required and forbidden conditions apply to the definition in the chosen context. Recommendations and classifications are guidance. **Reset preview** discards only temporary changes. In the UIKit editor, **Edit** selects anatomy and **Preview** enables native interaction.

### Responsive previews

In **Product DS → Pages → Application**, register a local component as a screen and create an application. Place snapshots on a sheet, choose a scenario, then edit local overrides under **State and bindings**. A connection starts as documentation. Assign a public event to apply its target snapshot or select an existing action. A snapshot transition retains unmentioned state. An action uses the live state and Router, and its target supplies expectations only.

Choose **Authentication example** for an editable flow. Play it, stop playback and choose **Connect Auth Store** to use the typed Pinia adapter. Capture explicitly to keep a runtime state. Captions, scenarios, device frames and playback traces stay outside production delivery. Application code blocks support local TypeScript inspection. Preview executes only installed adapters. Imported code blocks never execute in the editor.

In **Product DS → Localization**, add a BCP 47 locale or load the Account Settings example in a product without a registry. Open **Text source** to convert a literal, then edit translations by key. Use named parameters such as `{name}`. Plural messages use Vue I18n pipes in the displayed order of the locale’s supported Intl categories. Select **Compare locales** for a sheet and **Validation** to measure rendered instances after fonts load. The preview selector changes inherited languages. An explicit snapshot language takes precedence. The JSON editor imports one language with an explicit merge policy. Enable **Keep dynamic keys** for unknown external consumers.

To try a layout, choose **Alma Frost** in **Version history → Workspace template** when creating a ProductDS. In **Product DS → Workspace**, choose **ApplicationShell** as the sheet template and name the new page. Use **Add to View** to insert a compatible layout or derive a linked layout from GridLayout. **Edit source** opens the shared definition. **Return to composition** takes you back to its caller.

Select a composition on a page and choose **Create Responsive Preview**. Each App preview references that same composition. Choose a preset in the canvas toolbar, type logical dimensions or drag a resize handle. Use **Responsive Matrix** to inspect rules. The ruler uses the active matrix thresholds. Zoom and pixel ratio leave logical widths unchanged. The inspector can save a custom preset on the view, simulate safe areas or wrap the App in a device frame. Disable **Bind App to Screen** to test another logical size inside the preset screen.

The document keeps the preview settings for undo and restore. Production builds unwrap the editor views and use the source instance's inclusion setting. They retain responsive rules and omit simulated device settings.

### Spatial compositions

Use `appendSpatial(definition, 'IDE', 'main')` to add a layout with stable child slots. The state input `main-expansion` accepts `collapsed` or `expanded`. The `main-interaction` facet selects `overlay` or `container`. Preserve the part IDs when overriding a recipe. The region controls layout participation while the nested Container retains its own geometry and appearance. Store runtime expansion and resize preferences outside the design document. The exported layout references existing sizing and motion tokens.

### Composition tree

Use `compositionIndex(componentRegistry(catalog, manifest), product, context)` to inspect allowed slot choices, anatomy, cardinality and parent paths. Omit the product for the original UI Kit. Expand a library row to inspect a branch. Search opens matching owner paths temporarily. Clearing search restores saved disclosures. Use Layers for the actual instance. A composition path grants no additional insertion rights.

Select a slot in **Layers** or **Inspector → Composition**. Paste appends content. Use **Replace** to change an occupied single slot. Slot context passes declared values to direct subscribers. Forward them explicitly at the next slot boundary.

Core UIKit publishes both Field purposes in `fieldSlotContracts`. The ID `field.default.control` selects a single replaceable control. The ID `field.default.structural` selects ordered form content such as labels, controls and hints. Existing constraints with unknown origins retain their saved limits and accepted components. **Reset to UIKit** asks for a purpose only if the Field has no pinned ID. An incompatible choice leaves the slot and its children unchanged. Subsequent resets restore the pinned contract.
