# Alma Tokens

A web editor for design tokens and a set of standalone token generators. Requires Node.js 22.18+ and pnpm 10.34.10.

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm build
pnpm test
pnpm typecheck
```

| Directory | Purpose |
| --- | --- |
| `apps/alma-tokens-builder` | Web editor, preview, local drafts and projects, import and export |
| `apps/examples` | Standalone workbench examples composed with Alma archetypes and Vue recipes |
| `generators/colors` | Alma palettes generated with HCT (MD3) by default and returned as HEX values |
| `generators/foundations` | Foundation sizes, spacing, radii, borders, elevation, and platform profiles |
| `generators/typography` | Type scales, presets, and per-style calibration |
| `generators/md3` | Material Design 3 colors, typography, shape, state, elevation, and motion, with adapters for DTCG, CSS, and the shared token model |
| [`packages/cli`](#proposed-alma-cli) | Proposed command-line interface, JSON schemas and contract tests |
| `packages/core/tokens`, `packages/core/exporters` | Token model and web export to CSS, SCSS, Less, JSON, JavaScript, TypeScript, and Tailwind |
| `packages/ds-vue` | Alma design system for Vue and editor components |
| `packages/tokens` | Design system CSS profile and archived SCSS recipes |

## Browser editor

Run `pnpm dev` and open the address printed by Vite. The editor computes themes, validates tokens and prepares exports in a browser worker. Project data stays in the browser. For a static build run `pnpm build:web` and serve `apps/alma-tokens-builder/dist/` over HTTPS or localhost. Use `pnpm preview` to check the build locally.

The build writes HTTP response rules to `dist/_headers`. On hosts without support for this file, configure the same headers on the server. Local preview sends them automatically. The Content Security Policy runs in report-only mode. Check browser diagnostics for violations when using the canvas, workers, assets and font catalog. No remote reporting endpoint is configured. For enforcement after validation, serve the policy as `Content-Security-Policy`.

Pull requests run GitHub Dependency Review against the base revision. Enable the GitHub dependency graph for this check. New high and critical dependency advisories fail the check. Workflow actions use full commit hashes.

Token and Product JSON imports accept up to 64 MiB, 128 levels of nesting and 2,000,000 nodes per document. Figma sync applies the byte limit across the selected files.

The editor opens the existing draft by default. Select **Projects** to create or reopen named projects. **Open draft** returns to the original draft. The device saving preference applies to the draft. Named projects save automatically in IndexedDB. A stale tab cannot overwrite a newer revision.

[ProjectDocument](apps/alma-tokens-builder/src/draftStorage.ts) stores the full editable config and export settings in the versioned `alma.project` format. Generated tokens are rebuilt on open. Storage is specific to the browser profile, host and port. Use the same address each time and export a token graph before clearing site data or moving to another device.

### Project settings

Open **Settings → Project → Platforms**. Choose a primary target, add a preset or duplicate a target. **Input & States** controls device capabilities and state rules. **Target Size** shows the effective minimum and lets you test two adjacent buttons. **Accessibility** summarizes focus and contrast checks. Review the changes and select **Apply** to create one undo step. **Cancel** discards the draft. **Preferences → Editor** controls the interface theme, live preview and device draft saving. **Interface theme → Follow preview** keeps the shell in sync with the selected appearance by default. Choose **Light**, **Dark** or **System** to control the shell independently on this device.

Projects without `settings.interaction` keep their existing output and states. Select **Use platform recommendations** to review a migration. If the old platform minimum and the selected axis disagree, choose which value to use. Version 1 stores each target's ID, preset version, input profile and overrides. Disabling a target keeps its settings. Deleting it removes its overrides.

In **Themes → Alma → default → Surface**, **Shared** shows the intersection of the enabled targets for that role. Add Mobile · Touch alongside Desktop to see five shared states. Select Desktop to view Hover. Use **Override for this target** for an exception. **Mixed** marks bindings that vary between targets. The preview selector leaves the project's primary target and output selection unchanged.

In **Theme Transitions**, choose **Blend**, a duration and curve, then select two appearances. Pause or scrub the sample and interact with Button, Input and Menu. The sample handles Canvas and the Action / Solid / Low surface. Text and background pairs with uncertain contrast switch together. Forced colors and reduced motion use instant theme changes.

**Output → Shared** uses common rules. **Targeted** gives each selected target its own folder in the Web ZIP. For example, Desktop includes Hover and Mobile · Touch omits it. Use the corresponding target selector for individual registry exports. The editable project retains the authored states in either mode.

For a targeted Web build with a `desktop` folder, load its `alma.css` and use the matching browser adapter. With split stylesheets include `project.css` once alongside the generated styles.

```js
import { mountProject } from './desktop/project.js'

const model = await fetch(new URL('./desktop/project.json', import.meta.url)).then(r => r.json())
const controller = mountProject(document.documentElement, model)
controller.switchTheme('dark')
// Call controller.dispose() when the owning scope unmounts.
```

Set `data-theme` on the owning element for the initial appearance. Mount an independent controller for a separate local theme. The adapter tracks pointer events and changes to `data-theme`. CSS alone cannot distinguish a synthetic hover after touch from mouse input or drive the transition clock.

For a shared Web build, set `data-alma-target` on the mounted root to the target ID, or use `data-platform` for an axis with one target. Put `data-alma-hit` on the actual button and size the visual inside it separately. A 32 × 32 px visual can then sit inside a 44 × 44 px Mobile target. The minimum comes from the target override or its preset. Rotary-only input has no coordinate minimum. Values in pt, dp or mm need an appropriate platform adapter.

### Editor

Open **Editor → UI Kit** to edit a component. The first visit opens **Button**. Later visits reopen the last selected component. Choose a name in the list or type in the component picker next to **UI Kit**. From anywhere in the workspace, press **⌘/Ctrl+K** and search for a component by name.

Choose **All components** to browse the live catalog and recipe compositions. Select **Open** on a card for **Setup** and **API**. **+ Product DS** inserts a new example on the current product sheet. Choose **Make component** on that sheet to turn the example into a reusable product component.

In **UI Kit → Properties**, choose **focused** on Button or **selected** on Input to edit the **Focus ring**. Color follows the current variant across sizes. Width and offset follow the current size across densities. To restore shared settings, reset each override. The inner edge follows the component radius plus the offset, and the outer edge adds the stroke width. Rounded ends stay rounded. The shared color lives in **Themes → Accessibility** and the shared dimensions in **Geometry → Accessibility**.

The Editor toolbar sets the theme, density and platform for UI Kit, Product DS, state matrices, materials and brand docs. Platform starts with the project setting. Changing it here selects the platform tokens for this session and leaves the project defaults intact. Hover over the platform selector to see the minimum target size.

In a component, use **Properties**, **States** and **Content** where available to try variants. **Parameters** opens the side panel with **Theme**, **Geometry** and **Code**. The Surface matrix edits shared theme settings for the linked variant. Select a geometry row to open its source. For examples without a live token inspector, the panel lists matching references from the component styles.

Choose **Editor → Token code** to open a resizable editor below the canvas. In **State matrices**, change `token solid/background/hover : tone = 1` to `token solid/background/hover : tone = 3` and compare the Hover column. A valid draft updates the preview. **Apply** or **⌘/Ctrl+Enter** saves all changed values as one undoable project edit. **Revert** discards the draft. Closing the panel restores the project preview and keeps unapplied text until you reopen the panel or reload the page. Component detail uses the applied project theme. Returning to the overview restores the open draft.

Use **Jump to…** or **⌘/Ctrl+F** to find a treatment, opacity reference, prominence, palette seed, Foundation step or typography setting. **Alt+↑/↓** adjusts a value on the current line. **Ctrl+Space** suggests strategies and opacity references. Set a foreground or border tone to `inherit` to clear its override. Edit the values of existing declarations. The editor flags missing or duplicate paths, unknown names, incorrect types and invalid values before applying any changes.

### Editing a form composition

Insert **Login Form** or **Registration Form** in **Product DS**. Selecting a part in **Layers** creates an editable definition for that specimen. Use the inspector to wrap a branch in **Stack**, **Inline** or **Container**, move it, or drag another component onto the parent. **Convert to component** extracts a self-contained selection. **Save as pattern** makes the definition available for insertion by reference. Undo and redo apply to these edits.

**Container** presets supply defaults. A logical edge takes precedence over its axis, then the general inset, then the preset. **Default** continues resolution and **zero** clears an inset. **Stack** and **Inline** use the same spacing references. Choose **Shared preset** to save an inset with a base preset. Saving the same custom ID updates all linked instances.

Public settings appear as **Configured**. Use **Set override** for a local exception and **Reset** to restore its configured value. **Strict** validation blocks export of local overrides. **Extended** lists exceptions in the validation report. The JSON definition retains part IDs, bindings, slots and event names. Applications handle authentication through the form submit event. Preview events carry no field values.

### Product DS canvas and brand guidelines

Open **Editor → Product DS**. A **sheet** holds sections in a grid. Each **section** describes one component family and contains named **groups** of live examples. For instance, Actions → Button includes Primary, Secondary and Destructive groups. Foundations includes project typography and color scales. Forms starts with Field examples.

New canvases include an annotated example of every UI kit component. **Patterns** combines the same editable components into examples for creating a collection, exporting tokens, browsing records and archiving a collection. **Foundations** shows the full type scale and the current project palette. Use the search box in **Brand docs** to find sections by component, variant or annotation.

Projects from the single-board editor open with the starter sheets alongside the original **Product** sheet. After the first edit, sheet removals persist. **Brand docs → Load starter** offers to replace the entire canvas. Export **Product JSON** first to keep a separate copy of your edits.

**UI Kit** and **Product DS** use the project theme. Compare the same appearance, density, intent, treatment and prominence in **Themes → Surface**. The starting button uses Accent, Solid and Low, the base prominence. An explicit High selection uses the corresponding higher tone. **Reset specimen** restores the starting selection in UI Kit. In **Interact** on the Product DS canvas, hover, press, focus and selection respond to interaction. Inspect individual states in UI Kit or the Surface matrix. Older documents retain pinned settings in JSON for round trips.

- In **Editor → Product DS → Edit**, select a component or a nested child. Choose **Open Button in UI Kit** in the inspector to carry the supported variant settings into the editor. The action names the selected component, including a nested child. **Previous page** returns to the selection.
- Switch sheets in the strip above the canvas. Use **Add sheet**, double-click a sheet to rename it, or open a section’s settings to move it to another sheet.
- Drag an item from **Library** to empty space for a new section. Drop it on a section header for a new group, or inside a group to append below its examples. Clicking a UI kit entry reuses a matching group on this sheet when available. Use **+ Group** to start another group in the same family and **+ Component** to target a specific group.
- Select a section or group heading to edit its title and description. Use **Layers** to find a component by name or annotation. Duplicate an example for independent settings. Deleting the last example removes its empty group and any empty section.
- In **Edit**, click a component to select it. The blue frame follows the selected example at any zoom. You can select a nested button, an icon in a slot, or a child of a Card. Press **Esc** to move up a level. Click empty canvas space to deselect. **Select set** and the top-level layer select all variants.
- Double-click editable text, a button label, a Field label or an Input placeholder, or select it and press **Enter** or **F2**. **Enter** or clicking away saves the edit. **Shift+Enter** adds a line in Text. **Esc** cancels.
- Use the floating controls to change typography and color, choose a size or intent, reorder siblings, or add children to a Card. Drag a blue corner to preview supported sizes. Text stays within its current type style, such as body-sm through body-lg. Release to save one edit, or press **Esc** to cancel.
- Canvas changes apply to the selected example. Editing one of several variants separates it into its own set when necessary. A nested size change uses a per-variant override. Use the inspector to change shared properties across a set.
- To change a nested **Size** for just one example, click that example and edit the slot’s properties. For example, a leading Split Button can use md inside Button xl and sm inside Button md and lg. **Select set** shows **Mixed** when the sizes differ. Choosing a size or **Inherit** there replaces the local choices across the set.
- Use **Ctrl+C** to copy or **Ctrl+X** to cut. On macOS use **⌘**. Select a destination on any sheet, then press **Ctrl+V** or **⌘V**. The component clipboard lasts for the current editor session. Text fields keep their usual shortcuts.
- A canvas click targets one variant. Cutting or pasting its nested content splits that variant into a separate set if needed to preserve its siblings. In **Layers**, select a top-level item to copy the full set with its slots and annotation. The selected layer also shows its nested content. Select a group heading to paste into that group, or click empty space to paste as a new section.
- To paste into another component, select the destination and press **Ctrl+V**. Choose a slot if several are compatible. Pasting into a slot that supports multiple components adds the new component at the end. A Card accepts content in the clicked part or in CardContent by default. You can also use **Paste** beside a compatible slot in the inspector. Pasting a full set into a single slot uses the first variant.
- Editing a shared composition updates its instances. Select a saved part to copy or cut standalone content. Keep parts with locks, bindings or host behavior in their composition. You can select the full composition in **Layers** to copy its reference.
- To compare states, select a sample and open **Editor → State matrices**. For example, **Button.accent** lists the sizes, treatments, prominence levels and slots used on your sheets. Its columns show Default, Hover, Pressed, Focused, Selected and Disabled under the current theme and density. Each component uses the preview states its UI kit API supports.
- Search by component or intent, or filter by sheet. Rows include components in slots, Card parts, Field controls and active composition branches. Follow the sheet and section link to edit the source on the canvas. The comparison updates automatically and stores no extra layers or pinned states.
- Choose sizes directly. Use **+** beside another axis to include several values. Large combinations are paginated. **Inherit** uses the preview default.
- Use **Typography** and **Icon Size** in the right inspector to size content independently of the control. Typography follows the project’s text styles, with font size and line height shown in pixels. Named icon sizes follow the theme and density. Fixed pixel sizes stay constant. Choose **Inherit** to clear a setting.
- In **Product DS**, use **+** beside either axis to compare combinations. An explicit size on a slotted Icon or a style on Text takes precedence over the parent. Shared composition parts expose the same settings as facets. In **Editor → UI Kit**, use **Reset specimen** to clear the preview settings.
- Add **AlmaBrand** from **Data display**, or pick it in a slot such as **Button → Leading**. Use **Choose logo** to search by company. The **Variant** and **Appearance** menus show the available mark, standard logo and color options. Monochrome logos follow the foreground color. The project stores the logo key, for example `github_mark_monochrome`. In Vue, import `AlmaBrand` from `@alma-tokens/ds-vue` and use `<AlmaBrand logo="google_mark_default" size="md" />`. Set `decorative` when nearby text names the company.
- Add **Image** from **Data display** or choose it inside a Card or slot. The default thumbnail follows the theme’s size and radius. Use **Upload image** or choose a project asset. Set **Layout** to **wide** for a 16∶9 frame. **Cover** crops to fill it, while **Contain** keeps the whole image visible. Add **Alt text** for meaningful images. Product JSON includes a copy of the image. **Remove image** restores the placeholder.
- Start with an empty **Card** in **Surfaces**. In **Card structure**, add **CardHeader**, **CardContent** or **CardFooter**. Use **+** beside a part to pick a component, including another Card. Choose **Select multiple** to add several in one step. Dragging a UI kit component onto an empty card creates CardContent. Drop directly onto a part to append there.
- Click a child on the canvas or expand its row to edit its text, properties and slots. Use the arrows to reorder siblings and **Move to** to transfer a child to another part. Removing a part also removes its children. Undo restores them together.
- Click a component on the canvas to see **Slots** at the top of the right inspector. Choose a slot, search the UI kit and click a result. You can also use the arrow keys and Enter. Escape cancels the choice.
- In **Forms → Field**, the **Default** slot starts with an **Input**. Pick **Button** or another component to replace it. Expand **Default properties** to edit that component and its own slots. The field label stays on the group. Use **×** to restore the input. In Vue, pass the control directly as a child, for example `<Field label="Attachment"><Button>Choose file</Button></Field>`.
- In **Editor → UI Kit**, switch **Library** to **Layers** to inspect the current preview. Diamonds mark components and angle brackets mark elements. Hover to highlight a layer, select it to keep the highlight, and use the arrow keys to navigate or collapse branches. In **Edit canvas**, selecting an editable layer opens its tools.
- In **Editor → UI Kit**, choose **Edit canvas** on a component with editable slots. Choose a position such as **+ Leading** and search for a component, or drag a catalog item onto the position. **+ Add slot** creates a named container where the component accepts inline content. Select the container to insert children. Double-click a label to edit it. Use the floating toolbar to move or remove a child and **Content** to edit its properties.
- Choose **Done** to try the result. UI Kit stores the composition with the project and shares it across sizes of that component. Existing Product DS examples and the Vue component API stay unchanged. **Reset specimen** clears the composition and preview settings. **Undo** restores the composition.
- Open the assigned component’s properties to customize it. Click its name to replace it or **×** to restore the original content. Changes apply to all sizes in the selected set. Icons inherit the button’s foreground color as you interact with it.
- To fill a slot with several components at once, choose **Select multiple** in the picker. Pick components in display order, including repeats. Click a numbered chip to remove it from the selection, then choose **Insert**. Undo removes the batch in one step.
- Use **+** beside a filled slot to append more components. Each child has its own properties. Use the arrows to reorder children or **×** to remove just one. Select a child directly on the canvas or in **Layers** to copy or cut it.
- Field controls and triggers accept a single child. Shared compositions respect the limits configured for each slot. Slots that require a specific child list compatible components only. The Native Select and Table examples manage their own options and rows.
- Choose **Interact** to hide editing tools and try the controls. Press **Esc** or choose **Edit** to resume editing. **UI Kit → All components** opens the full catalog and recipe compositions.

Drag empty space to pan. Pinch or use Ctrl/Cmd and the wheel to zoom. Drag a section by its header background to snap it to the grid. Occupied cells swap places. Each row follows the tallest section above it. **Fit** shows the sheet and **Tidy** closes gaps. With the canvas focused, press `0` for actual size, `1` to fit the sheet or `2` to focus the selection. Arrow keys move a section by one cell. Ctrl/Cmd+D duplicates a component and Delete removes it. Edits share the project’s undo and redo history.

Select a component and use **Annotation** in the right inspector to explain when to use it. **Brand docs** shows live examples, axes, slots and notes in sheet order. **Export Markdown** saves the written guidelines. **Product JSON** saves the editable sheets and their contents. To transfer them, open **Brand docs → Import JSON** and review the sheet count before replacing the canvas. The destination retains its tokens and project name. Legacy flat sets are grouped by UI Kit family when opened.

### Reusable ProductDS components

The **UI Kit** and **Product DS** menus show each component’s origin. **Source** identifies a standalone definition, **Alias** a forwarding reference and **Derived** a reference with local overrides. **Composite** is an independent tag, shown as stacked layers in narrow rows. Hover or focus a row to see its source, inheritance chain and override count. Right-click or press **Shift+F10** on a linked row and choose **Go to source** to inspect its immediate parent. The filter beside search works with the current query.

Select a sample in **Editor → Product DS → Edit** and choose **Make component**. Name the component, review its API and optionally select facets before choosing **Create component**. The new instance appears beside the source in the same section. A dashed violet outline marks component instances in Edit. **Cancel** leaves the sheet unchanged. Reopen **Facet map** from any instance to edit the shared definition. Applying the map makes one undoable edit.

On the **Product DS** canvas, a reusable component appears alongside groups of variants. Each sample changes one public input or state using the component’s own bindings. Click a sample to try its value on the instance. Click it again to release the selection. **More properties** shows additional choices. In **Interact**, these changes last until you leave the mode.

**Facet map → Component API** connects the live preview to its facets, states and props. Expand a group and try a value to see the result. A checkmark publishes the input directly. Clear it to keep the input private across all instances. **Apply changes** saves visibility and mappings. Test values stay in the dialog. Click a facet name to edit its connections.

Open **Editor → UI Kit → Button → Motion** and choose **Press feedback**. Hold the specimen with the pointer or Space to scale its visual layer to 93%. In **Graph**, drag the Pressed port to **Icon · Leading** and choose **Add rule** to move the icon down by 1 px. You can also use **+ Add motion** with the keyboard. **Pin state**, **Replay** and playback speed only affect the preview. **Rules** and **Graph** edit the same definition. Select a linked Product DS definition to override or disable a rule locally. **Inherit** removes that local change.

Use **Export HTML** in Motion after building the Web runtime. Open the file offline to try the component. CSS, API declarations and the Vue property mapping alone do not include the interaction adapter. A missing duration token can be replaced with explicit milliseconds in the inspector. To verify the production build, run `node tests/componentMotion.browser.mjs` in `apps/alma-tokens-builder`. Set `SHOTS` to keep screenshots and HTML in a chosen folder.

For **Input**, open **UI Kit → API → Facet map** to customize the published appearance, value, validation and native field properties. Use **Interact** to test the contract and **Export Vue TS** to generate `Input.api.ts`.

For **Button** and **IconButton**, open **UI Kit → API → Facet map**. Expand the root state, choose disabled and select **Expose as boolean**. The graph reuses the existing native input ID. Keep the whole state private for normal interaction. Use **Setup** for visual simulation and **Interact** to try the public inputs on the live control. A visual projection without a behavior adapter requires confirmation. Check the behavior before using it for selection, validation or other semantic states.

The saved Product definition contains the authored API. **Export API JSON** writes this source, its overrides and a derived view of the current API. Import validates the source and rebuilds the view. Existing definitions without projections keep their original behavior. **Export Vue TS** generates a local adapter such as `Button.api.ts` for the installed Vue kit. Regenerate the file after changing the contract. The package keeps its existing props, documented under **Compatibility**.

A projection contributes its value only while its boolean is true. Catalog capabilities expand a semantic value into the native behavior required by the target. A lock rejects changes. Competing values need distinct explicit integer priorities, with the highest winning and behavioral constraints taking precedence over visual choices. Releasing the input restores the applicable sparse override, binding, exposed caller value, local override or inherited default in that order. Host state and independent selection remain available. The first matching branch of a computed facet supplies its value.

**Make component** takes a snapshot of the saved UI Kit API when one is available. Local changes apply to the new definition. **Reset to inherited** refreshes its root API and overrides from the parent. **Detach** keeps the local snapshot and removes the parent reference.

The editor discovers props from the base component and its catalog axes. A promoted component keeps its original root. A composition with several independent roots uses explicitly exposed inputs. A binding, lock or explicit exposure takes precedence over automatic publication. **Managed props** shows the source or type of properties controlled by the component or its adapter. In **Preview**, private inputs are listed separately and computed values are read-only.

The **Facets** sidebar shows available patterns for the selected part alongside custom facets. Check a row or its checkbox to publish a facet. Select several in place, then use ↗ to edit a mapping. **Patterns** shows the same choices with all their values and destinations. Clearing a new, untouched selection restores its original properties. Clearing a saved or edited facet makes it private and keeps its connections. Competing patterns show which facet owns the property.

On a Button, **State** starts with a one-to-one map from its own interaction states to `Button.state`. Try connecting `hover` to `selected`. In **Interact**, hover, press and keyboard focus supply temporary inputs. Choose selected or disabled explicitly under **Preview**. **Status** is a separate choice that maps `error` to `intent = danger`. On Input and TextInput, **Validation** drives the invalid and success flags. The error row activates the danger styling and `aria-invalid` together.

In **Nodes**, drag between values or select a source value and then its destination. Select an incoming state to change its **intent**, **treatment**, **prominence** and output **state** together. For example, route hover to `danger.subtle.high.pressed` while keeping other states linked to the status facet. A diamond marks a row with property overrides. Choose **↳** to inherit an individual property again or **Reset row** to restore the native state and all three inherited properties. Each override is keyed by the incoming value, so mapping hover to pressed leaves the actual pressed row independent.

**Connect property** adds another output, including properties of other parts. **Table** edits the same bindings and their fallback values. **Custom** accepts comma-separated choices, a copied property domain or a boolean host state. **Combine with** expands the selected property into a computed facet while retaining the current values. For example, choose a different intent only when status is error and busy is true. The table supports up to 128 combinations. Use ordered computed rules for larger domains.

**Brand docs → Export mappings TS** downloads `facet-mappings.ts`. Look up a component by stable definition ID in `mappingSchemes`. For a component with status and busy inputs, `mapInputs(mappingSchemes[id], { status: 'error', busy: true })` returns addressed properties such as `root.intent`. For a self-state map, pass the current interaction as `{ state: 'hover' }`. The host supplies interaction events and any external property, slot or token references required by the rules. `mapFacet` applies one resolved facet, and `mapValue` evaluates one binding. Product JSON retains the full editable document and composition context. Its optional `variantOverrides` table stores only overridden cells, grouped by target address.

Open **Editor → Product DS → Library → Add composition examples**. The new **Compositions** sheet contains SearchBar, ActionGroup and Toolbar. This one undoable edit also sets the product Input treatment to subtle if there is no local setting. Existing sheets and explicitly selected axes are preserved. Use **Layers** to focus a specimen. Selecting a product component in the library adds another instance of its definition.

To start from your own set, choose **Create composition from first variant**. The editor copies that variant, including its assigned slots and Card children. A definition edit affects every reference to that definition. **Preview** controls affect only the selected specimen. Use **Save** beside a trial value to set its definition default. The query text and trial inputs stay outside Product JSON.

- Under **Product defaults** on a UIKit set, change the value inherited by unpinned instances. Inside a definition, select a part and use **Set override** even to pin an equal value. **Reset** removes the local entry. **Reset group** skips locks. The source button shows the inherited and effective values.
- Use **••• → Expose** to name a public input and narrow its choices. The target owns its local default. Use **Bind** for another target and choose direct transfer or an explicit map. **Unbind and override** replaces a binding in one undo step. A value lock protects its assignment. A binding lock protects the edge and continues to track its source.
- Choose **Add facet → Computed** and edit the ordered conditions and mandatory Else. The first match wins. Inspect the highlighted path or apply a decision table row to Preview. Finite tables cover only dependencies of this result, with a limit of 128 examples. A partial table is labelled. **Show when** removes a part or outlet from the rendered tree.
- Select a real insertion point with **Add slot**. Leave its public name empty for a private outlet. In **Allowed components**, select catalog types and choose all valid variants or specific groups. Every constrained axis must match within a group. Any group may match. A strict empty list permits nothing. A named group follows its source set by ID. **Use current variant** previews exactly which visual axes will be recorded.
- Choose **Content**, **Fallback** or **Preview only** for insertion. **Omit** uses the authored contents or fallback and **Empty** explicitly suppresses them. In Toolbar, choose size md for IconButton to see only subtle. Switch the entire pair using the group buttons. A Button or SearchBar needs regular layout. Switching to compact keeps the definition available for repair.

In **Interact**, open **Props** under a component with exposed inputs. Change `validation` or pin a `state` while trying the component. **Auto** follows live state again. **Preview** restores an input’s value from Edit. Computed values update with the component. Closing the menu keeps your choices for this instance. **Reset** clears them, and leaving Interact clears all temporary choices.

Try typing in SearchBar and press Tab then Enter to clear. With the field filled, open **Props** and toggle busy. The indicator takes priority. The demonstration host owns text and focus. The JSON contains a declarative output event and host requirements. The adapter accepts typed slot records. Arbitrary Vue VNodes cannot be identified reliably and have no supported insertion path.

**Brand docs → Product JSON** exports the existing version 3 sheets with an optional versioned `product` section. `definitions` holds new structures, `changes` describes changes to a pinned parent, `overrides` holds addressed assignments and `defaults` holds UIKit product defaults. A literal is stored directly and a dimension reference retains its token ID. A derived product includes its pinned parent in `extends`. For a base mismatch, restore the matching parent or migrate the listed IDs and revise the pin. Reset omits a local assignment from the next full snapshot. Invalid drafts remain editable and cannot be exported as valid contracts.

The JSON also contains `theme` for supported `defineTheme` defaults and `agent.context` plus `agent.components` for replay, decision tables and example traces. **Export Markdown** includes the readable instructions. In the builder's `workbench/product/contracts` modules use `unpack(document.product)` with `resolvePublic(product, document.agent.context, componentId, call)` for API names. Use `resolve` with stable IDs for stored relationships and the exported example call. The import path rebuilds derived data from the destination catalog and token context. Existing token and semantic mapping exports remain independent.

### Adaptive ProductDS controls

Open **Editor → Product DS → Forms → Layers** and inspect **Short list**. Expand **Runtime · Select.md**, then choose **Connect adaptive list**. The starter keeps the standard Select until connected. **Compare from here** pins temporary inputs. With desktop and touch, compare **Container px** at 320 and 800. Try the same widths after clearing touch. Change **Template presentation** for the shared rule or **Local presentation** for just one branch. **Reset branch** restores inheritance. Undo and redo use the sheet history. **Brand docs → Product JSON** downloads the editable project and the resolved preview. Viewport, container, text scale and trial capabilities are runtime facts. Saving a rule leaves those preview choices outside the authored theme.

Use [the three-control example](apps/alma-tokens-builder/tests/fixtures/adaptive.json) or the downloaded JSON. The optional `product.responsive.version = 1` extension keeps `alma.product` version 3 readable alongside earlier documents. On import the editor validates authored data and regenerates derived values. `delivery.rules` version 1 carries the selected recipe bindings and the profile inputs needed to recompute them. `delivery.result` contains effective facets, active slots and state, required host actions, dimensions in CSS px, current dependencies, presentation and instructions. `delivery.theme.paint` closes the state-specific color references over the downloaded appearance using the DTCG registry. Other appearances require their corresponding theme export. The general Surface catalog stays in the recipe export.

```ts
import { resolveProduct } from '@alma-tokens/core-tokens/product'
import { webProduct } from '@alma-tokens/tokens/product'
import { Button, Input, Select } from '@alma-tokens/ds-vue'
import '@alma-tokens/ds-vue/runtime.css'

const { rules } = documentJson.delivery
const facts = {
  viewport: 1024, container: 320, touch: true, pointer: true, keyboard: true,
  supported: ['Sheet', 'Popover'] as ('Sheet' | 'Popover')[],
}
const trace = resolveProduct(rules, facts, true)
const resolved = webProduct(rules, facts)
```

Bind `resolved.scope` to the surrounding element and pass `resolved.button`, `resolved.input` and `resolved.select` to the public components with Vue `v-bind`. Keep the same Select instance, `v-model`, `items` and accessible label across updates. Measure the container with ResizeObserver and recompute when facts change. The host supplies input capabilities independently, including on hybrid devices. See [the standalone consumer](apps/alma-tokens-builder/tests/productConsumer.ts). The last argument of either resolver enables detailed alias traces.

| Input | Resolution |
| --- | --- |
| Execution | `platform.target` and `platform.adapter` describe the project. The Vue web adapter supplies Popover and Sheet. Core assumes Popover alone when support is unknown. Native renderers are outside this adapter. |
| Profile | The temporary profile wins for preview. The project uses `foundations.profile` with ios mapped to mobile. A missing legacy choice falls back to `axes.selection.platform`. Preset ID, profile version and origin travel with the result. `composition.profile` tracks view calibration. The platform axis independently selects the target minimum. |
| Calibration | Explicit desktop, mobile, web and hmi scopes supply Foundation scales and typography. Profile defaults use 16, 17, 16 and 21 px bases respectively. Saved scale references and custom typography calibration survive. Density selects the control aliases within the profile. Appearance selects the theme and typography settings. Unscoped Vue retains its historical calibration. |
| Space and input | Container width takes precedence over viewport. Narrow means strictly below the active profile's breakpoint. Unknown capabilities are false. Pointer and keyboard can coexist with touch. Width changes leave the chosen platform and profile intact. |
| Accessibility | Text scale multiplies type and line heights. Device pixel ratio controls border snapping. Safe area, keyboard height and reduced motion are passed through and reported as unsupported by this resolver. The host owns their application. |

The overlay contract has one outlet. A Sheet uses side bottom and a Popover uses placement bottom-start. The template chain supplies unique branch IDs. The highest matching priority wins. Ties are errors. The winning branch reads its local cell first, then its template value. An absent cell inherits, an explicit equal value stays pinned, and `self` reads the original Popover. Reset deletes the cell. A lock names the owner and rejects local changes. The slot policy and adapter support apply last. An unavailable result uses the declared fallback or yields a diagnostic. Switching an open list preserves the value and focus with one overlay. Escape closes and returns to the trigger.

Button reserves the larger of its surface and the platform minimum, also considering `sizing.control.minTouch` (the web alias for `sizing/8`) when touch is available. The adapter reserves margins equal to the clickable extension on each side. Use a wrapping flex row with enough space for a single target. Give icon-only buttons an accessible name. Input takes the maximum of intrinsic height, minimum height and the line box with both paddings and borders. Use Field for the label and associate the wrapping `data-field-message` alert with the input through `aria-describedby`.

Run `pnpm verify:product` at the workspace root with Playwright Chromium installed. This builds the production app and checks the md recipes, editor, independent consumer, CSS parity and contrast. Inspect `reports/product/parity.json`, `runtime-contrast.json` and `button-contrast.json`. Set `ALMA_OLD_THEME` and `ALMA_OLD_RUNTIME` to absolute CSS snapshot paths for a before column. `ALMA_BASELINE_CSS` adds a contrast baseline. The audit records unlinked IDs separately from verified comparisons.

## Runtime colors

Open **Editor → Colors** in the preview toolbar. Pick a role to see its Foundation seed and both scales. Enter a six-digit hex color, use the swatch or bind another registered seed. **Inherit** takes the role's Foundation algorithm. The WCAG readout checks affected pairs in the active appearance without correcting the color. Changes survive switching previews and themes in this editor session. **Reset all** discards the trial. **Apply to project** commits one undoable Foundation edit and separates shared seeds as needed.

Under **Export → CSS → Web package (ZIP)** choose **Static** for materialized token colors, **Referenced** for CSS role aliases, or **Runtime** for aliases with a versioned manifest, standalone ES module and declarations. Only Runtime includes JavaScript. Load `alma.css` for a full export, or load `tokens.css`, then `themes.css` and the component styles you selected. Serve the extracted files from the same directory.

```ts
import { createColorRuntime, type ColorManifest } from './runtime.js'

const manifest: ColorManifest = await fetch('./colors.manifest.json').then(r => r.json())
const colors = createColorRuntime({ manifest, target: document.documentElement })
const unsubscribe = colors.subscribe(ids => console.log(ids, colors.getChanges()))
colors.set('accent', '#8B5CF6', { algorithm: 'oklch' })
colors.update({ accent: '#EC4899', neutral: '#64748B' })
console.log(colors.get('accent'), colors.getScale('accent'))
colors.setRoleSeed('accent', manifest.roles.accent.seedId)
colors.reset('accent')
colors.resetAll()
unsubscribe()
colors.destroy()
```

The same API is available from `@alma-tokens/colors/runtime`. Omit the target for pure scale generation. Use separate instances on different elements for independent scopes. A reset reveals the inherited palette. The runtime restores prior inline styles on detach or destroy. The manifest stores the exact project stops, source references, original swatches, alpha bytes and CSS names. Engine version 1.0.0 identifies the existing generation curves and sRGB gamut handling. Alpha uses the seed RGB and the Foundation opacity curve. Theme opacity tokens remain independent.

Nested scopes use CSS `@scope` and relative color syntax. Keep roles linked in the source graph. Gradient stops follow the referenced color roles. Runtime preserves selected tone references and reports contrast in the editor. Rebuilding a project can rerun configured contrast policies. The synchronous offline runtime includes all five algorithms, including Material Color Utilities for HCT.

## Font selection

Search **Typography → Setup → Fonts**, an individual style, or **Platform → Visual baseline** for a family. The builder fetches the Google Fonts catalog from [Fontsource](https://fontsource.org/docs/api/fonts) and loads selected families through the [Google Fonts CSS API](https://developers.google.com/fonts/docs/css2). Geist and Geist Mono are bundled. The exported tokens contain the family names. Load the fonts separately in the consuming app.

In supported browsers, choose **Add local fonts** and allow access to list installed families for this session. You can also enter a family name manually, including when the online catalog is unavailable.

## Surface materials

In **Themes**, open **default** under Alma or AlmaFrost and choose **Materials** from the top toolbar. Select `floatingChrome` or enter an ID and extend a preset. Change its label freely. References use the ID. Edit the base or switch to the current Light/Dark override. Switching to Frosted Glass preserves the inactive refraction and dispersion values. Follow a usage link to edit a component recipe. A preset with dependents cannot be deleted.

In **Editor → UI Kit**, choose a material on Surface, Popover, Sidebar or Button. **Inherit** follows the theme default, **None** restores the standard surface. Fields show their sources. Set dispersion to `0` for an explicit override, then **Reset** it to follow the preset again. Recipe locks prevent local edits. In **Editor → Product DS**, choose **Add FloatingToolbar**. Its exposed material targets `chrome.material`. Both action buttons are locked to `none`. In the composition inspector you can also override a single Popover part’s dispersion. **Editor → Materials** compares the renderers over scrolling rows. Open Settings to inspect the popup and enable **Diagnostics** to see the actual renderer and any fallback reason.

### Connecting a Vue scene

Register the content *inside* the scroller, with the floating controls in a sibling layer. Use a separate provider per scene. This example works with the package CSS and a client bundler that supports Vue SFCs.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import {
  AlmaThemeProvider, Button, Popover, Surface, defaultTheme, defineTheme, provideMaterialScene,
} from '@alma-tokens/ds-vue'
import '@alma-tokens/ds-vue/styles.css'

const source = ref<HTMLElement | null>(null)
const reducedTransparency = ref(false)
provideMaterialScene({ source, reducedTransparency })

const product = defineTheme({
  name: 'Collections',
  base: defaultTheme,
  materials: {
    floatingChrome: {
      kind: 'liquidGlass', refraction: 0.16, dispersion: 0.15, frost: 0.1,
      blur: { value: 4, unit: 'px' }, saturation: 1.2, tintOpacity: 0.28,
      fallback: 'frostedGlass',
    },
  },
  modes: { dark: { materials: { floatingChrome: { frost: 0.18 } } } },
  components: { Popover: { defaults: { material: 'floatingChrome' } } },
})
</script>

<template>
  <AlmaThemeProvider :theme="product" mode="system">
    <label><input v-model="reducedTransparency" type="checkbox"> Reduce transparency</label>
    <div class="scene">
      <div class="scroller" tabindex="0" aria-label="Collections">
        <div ref="source" class="rows">
          <div v-for="i in 36" :key="i">Collection {{ i }} · {{ 3 * i }} items</div>
        </div>
      </div>
      <Surface as="section" class="toolbar" material="floatingChrome" aria-label="FloatingToolbar">
        <Button material="none" treatment="transparent">Undo</Button>
        <Popover title="Settings" :material-overrides="{ dispersion: 0 }">
          <template #trigger><Button material="none">Settings</Button></template>
          <label><input type="checkbox"> Include archived collections</label>
        </Popover>
        <Button material="none" intent="accent">Save</Button>
      </Surface>
    </div>
  </AlmaThemeProvider>
</template>

<style scoped>
.scene { position: relative; isolation: isolate; }
.scroller { height: 360px; overflow: auto; }
.rows { color: #152132; background: #fafafa; }
.rows > div { padding: 14px; border-bottom: 1px solid #25334a; }
.rows > div:nth-child(3n) { background: repeating-linear-gradient(90deg,#dbeafe 0 22px,#5281ab 22px 25px); }
.toolbar { position: absolute; top: 48px; left: 12px; padding: 12px; flex-direction: row; gap: 8px; }
</style>
```

The source can also be a canvas. A reactive `revision` passed to `provideMaterialScene` invalidates pixels after changes outside the observed DOM, such as a new stylesheet. Keep sources local, readable and separate from lenses. Avoid cross-origin resources without CORS, video, iframes, the whole document and nested glass in the source. Keep a teleported panel in the same document and provide the matching CSS theme at the destination.

Alma loads the public `simple-liquid-glass/webgl` entry of version 6.0.0 on demand. Its analytical lens uses the actual rounded rectangle. Each surface has a presentation canvas. The engine shares captures per source and pools WebGL contexts. The adapter admits up to 16 active or pending lenses per runtime. Unsupported shapes, missing sources, budget exhaustion and engine failures use the preset fallback. The default is Frosted Glass using CSS backdrop blur, then a readable standard surface. Forced colors and reduced transparency go directly to the standard surface. No decorative motion is added. The semantic background alpha is multiplied by `tintOpacity` once over a theme frost veil and a neutral contrast layer. Verify contrast with the chosen product palette and real content.

### Product DS and verification

**Brand docs → Product JSON** exports the editable composition, the theme patch, `surfaceMaterials` v1 and agent examples. Read `surfaceMaterials.contract` for parts, ranges, units and fallback behavior, `config` for authored links and `parts.Popover.dark.origins` for field provenance. Inspect `agent.components.floatingToolbar.sample.roots` for the root assignment and the two nested actions. A renderer without refraction uses the declared frosted fallback. A user who disables transparency gets the solid surface. Neither changes the saved assignment. **Import JSON** restores links and sparse overrides. Recipe JSON, TypeScript, the DTCG recipe extension and Markdown use the same resolver. Optical scalars are numbers and blur is a px dimension.

Run `pnpm storybook` and open [Foundations → Materials → Floating Toolbar](http://127.0.0.1:6006/?path=/story/foundations-materials--floating-toolbar). Check the graphics backend in `chrome://gpu` and look for `webgl` in Diagnostics. Scroll a striped row under the edge. In Controls, change only `config.materials.floatingChrome.refraction` from 0 to 0.32. Repeat with Dark, Missing Source and Reduced Transparency.

```sh
pnpm --filter @alma-tokens/ds-vue test:materials
HARDWARE=1 pnpm --filter @alma-tokens/ds-vue test:materials
pnpm build:web
pnpm --filter alma-tokens-builder exec node tests/materials.browser.mjs
```

The browser fixture reports Chromium, GPU, DPR, compressed engine size, a pixel comparison, live engine counts before and after 12 popup cycles, and p95 over 90 warm scroll frames for one and three panels. The hardware run rejects software renderers.

## Gradients and assets

Open **Themes → default → Meta → Gradients** to manage brand gradients. New Alma projects include **Meadow**. Enter a name and choose **Add gradient** to create another. **Preview** shows all saved gradients and **Code** lists their CSS variables. Choose **Edit states** to open the same gradient in **Archetypes → Gradient Surface**. Both views use the same library and preserve existing background bindings. Each stop references a color role such as `accent/400`. Opening an older project maps each literal stop to its nearest available role in OKLab, so some colors may shift.

The first layer paints on top. Add, duplicate, reorder, hide or remove layers. Choose linear, radial or conic geometry. Click the ramp to insert a stop, then drag it or use the arrow keys. Choose a role for the selected stop and adjust its opacity. Layer opacity multiplies each stop's opacity.

**Hover**, **Pressed**, **Focused**, **Selected** and **Disabled** inherit the **Default** stack and position. Change the position, transition duration and easing independently. **Customize layers** copies the default stack into that state. **Reset state** restores inheritance. Position controls move an enlarged gradient within the button while any underlying image stays centered. A new stack replaces the previous one immediately and the position animates. **Idle loop** alternates continuously between the default position and a destination, with a configurable duration per direction. Reduced motion keeps the state paints and skips movement.

Use **Assets → Images**, **Patterns** or **BrandShapes** to import PNG, JPEG, WebP, AVIF, GIF and SVG files. Images cover the frame, patterns tile at their intrinsic size and brand shapes fit inside the frame. Files are embedded in the project. Replacing a file or editing a gradient updates its uses. The library lists direct uses and protects linked entries from deletion.

Choose up to 32 files per upload. Each file can contain up to 16 MiB and 16,777,216 pixels. The entire selection can contain up to 32 MiB and 33,554,432 pixels. The editor checks each image in sequence and adds the selection only if all files pass. For embedded images in imported JSON, the editor checks the data URL format and the 16 MiB limit per image. Pixel limits apply to direct image uploads.

In **Themes → default → Archetypes**, select a surface and choose **Gradient background** and **Image background**. Each appearance has independent bindings. Surface shares a binding across all intents, prominence levels and states of the selected treatment. The gradient paints above the image and the existing background color. In **Component appearance**, Button and Input can inherit either layer from Surface, replace it or turn it off with **None**. The editor marks contrast on painted backgrounds as unchecked. Generated high-contrast appearances use the verified colors alone.

The editable model stores `themes.gradients`, `assets` and `axes.appearance[mode].backgroundLayers`. Library keys remain stable when labels change. CSS and SCSS expose `--alma-gradient-<id>`, `--alma-asset-<id>` and the background image, size and repeat lists for each target. A custom surface can use these alongside its background color.

```css
.hero {
  background-color: var(--alma-color-panel-bg);
  background-image: var(--alma-effect-background-panel-image, none);
  background-size: var(--alma-effect-background-panel-size, auto);
  background-repeat: var(--alma-effect-background-panel-repeat, no-repeat);
  background-position: center;
}
```

The TypeScript export includes `backgrounds` with the library and appearance bindings. DTCG packages carry `backgrounds.json` and resolved documents use the `org.alma.backgrounds` extension. The Vue theme API accepts the same definitions.

```ts
import { defineTheme } from '@alma-tokens/ds-vue/theme'

const theme = defineTheme({
  name: 'Editorial',
  gradients: {
    glaze: {
      name: 'Glaze',
      motion: { x: 15, y: 50, duration: 250, easing: 'ease-in-out' },
      idle: { x: 60, y: 50, duration: 4000, easing: 'ease-in-out' },
      states: { hover: { motion: { x: 90, y: 50, duration: 400, easing: 'ease-out' } } },
      layers: [{
        type: 'radial', x: 25, y: 0, angle: 0,
        stops: [
          { color: 'neutral/0', opacity: 35, position: 0 },
          { color: 'neutral/0', opacity: 0, position: 100 },
        ],
      }],
    },
  },
  backgrounds: { 'surface/solid': { gradient: 'glaze' } },
  modes: { dark: { backgrounds: { 'input/solid': { gradient: 'none' } } } },
})
```

## Icon library

Open **Icons** in the builder to browse the standard variants from `alma-icons`. Each row shows outline and fill in weight order from 100 to 500. Hover over a glyph for its exact package key. Search by name or key and use Enter or Shift+Enter to cycle through matches.

Drag or scroll to pan. Pinch, double-click, or use Ctrl/⌘ with the wheel to zoom. **Fit all** shows the full board. Click the percentage to restore 100%. With the canvas focused, use the arrow keys, +, −, 0 and Home.

`ZoomCanvas` from `@alma-tokens/ds-vue` accepts content through its default slot. Give the viewport a height and a descriptive `label`. The component exposes `zoom`, `zoomTo(scale)`, `fit()` and `reveal(element)`.

### Icon size

Open **Editor → UI Kit → Data display → Icon → Properties → Size**. The `sm`, `md` and `lg` sizes use the project’s Icon geometry at the selected density. Reset restores `md`. The workbench also retains the fixed `xs` and `xl` examples from Figma.

In **Editor → Product DS**, choose several sizes to compare the same glyph. In a Button slot, **Inherit** follows the button’s icon size. Select a named size to follow Icon geometry or a pixel value for a fixed dimension. The icon follows the button foreground in each interaction state.

Use `<Icon name="check" size="md" />` in Vue. A numeric prop such as `:size="20"` sets both dimensions in pixels. Configure the default with `components.Icon.defaults.size` in `defineTheme`.

### Vue icon libraries

Use **Icons → Icon library** to switch to Lucide, Tabler or Heroicons (Outline, Solid, Mini or Micro). Search by component name or a term such as `arrow-down`. Select a tile to copy the named Vue import. The builder loads the selected catalog and preview chunks locally. A license link accompanies each collection.

Install the libraries you use in your application. For example, run `pnpm add @lucide/vue @heroicons/vue @tabler/icons-vue` to use all three. For a single icon, pass its Vue component directly to `Icon` or `IconButton`. For a reusable set, map DS names to named imports. The example also works with your own Vue SVG components.

```vue
<script setup lang="ts">
import { Camera, Check, ChevronDown, X } from '@lucide/vue'
import { CheckIcon } from '@heroicons/vue/24/outline'
import { IconCheck } from '@tabler/icons-vue'
import { AlmaThemeProvider, Icon, IconButton, defineIconLibrary } from '@alma-tokens/ds-vue'
import { defineTheme } from '@alma-tokens/ds-vue/theme'

const lucide = defineIconLibrary('lucide', {
  check: Check, close: X, 'arrow-down': ChevronDown, camera: Camera,
})
const hero = defineIconLibrary('hero', { check: CheckIcon })
const tabler = defineIconLibrary('tabler', { check: IconCheck })
const theme = defineTheme({ name: 'product', icons: { library: lucide.name } })
</script>

<template>
  <IconButton :icon="Camera" label="Take a photo" />
  <AlmaThemeProvider :theme="theme" :icon-libraries="[lucide, hero, tabler]">
    <Icon name="check" label="Done" :size="24" />
    <IconButton name="close" label="Close" />
    <Icon :name="lucide.icon('camera')" label="Camera" />
    <Icon name="hero:check" label="Heroicons" />
    <Icon name="alma:check" label="Alma" />
    <AlmaThemeProvider :overrides="{ icons: { library: 'tabler' } }">
      <Icon name="check" label="Tabler" />
    </AlmaThemeProvider>
  </AlmaThemeProvider>
</template>
```

A direct component takes priority. A qualified name selects one library. The typed `library.icon(key)` helper checks the key. Unqualified DS names use the active library and fall back to Alma for missing entries. A missing qualified name renders the fallback slot. The built-in library name `alma` is reserved. Nested providers inherit libraries and can replace a library locally by name. The pure theme stores only the library name. Component imports stay in Vue code.

This applies to `Icon`, `IconButton` and controls that use named icons internally. Directly imported glyphs and custom slots retain their original artwork. See **Components / Data Display / Icon libraries** in Storybook.

## Vue composition and MCP

The public [component manifest](packages/ds-vue/contracts/components.json) is available from `@alma-tokens/ds-vue/contracts/components`. It records the package entry point, runtime props, model bindings, events, slots, dependencies and CSS token references. Paths are relative to `packages/ds-vue`. Read the per-component `composition` constraints before generating a tree. Dependencies describe implementation imports. Only the composition rules describe child placement. Treat default expressions as source text.

Use `<Tooltip size="sm">` for compact shell text and spacing. On `InfoButton`, `tooltip-size="sm"` selects the same bubble independently of the button size. The default tooltip size is `md`.

Run `pnpm --dir packages/ds-vue components:generate` after editing a component. Run `components:check` to detect drift, `test:coverage` for compiled component CSS and `test:composition` for browser interactions. Handwritten constraints and Vue examples live in `scripts/composition.mjs` in the package.

`Group` arranges its default slot in a column (`vertical`) or a row (`horizontal`). Set `gap` to `none`, `sm`, `md` or `lg` on the View gap scale. The `widthStrategy` prop controls the group itself. `fill` spans the available width and `auto` fits the content. The exported Group recipe uses the same three axes.

```vue
<Group orientation="horizontal" gap="sm" width-strategy="auto">
  <Button>Cancel</Button>
  <Button intent="accent">Save</Button>
</Group>
```

```vue
<Trace>
  <TraceCollapsible>
    <TraceCollapsibleTrigger>
      <TraceLine>
        <TraceIcon><Icon name="console" /></TraceIcon>
        <TraceTitle>Ran git status --short</TraceTitle>
      </TraceLine>
    </TraceCollapsibleTrigger>
    <TraceCollapsibleContent>
      <CodeBlock size="sm"><CodeBlockContent wrap>{{ output }}</CodeBlockContent></CodeBlock>
    </TraceCollapsibleContent>
  </TraceCollapsible>
</Trace>

<ResizablePanelGroup v-model:size="sizes">
  <ResizablePanel :min-size="15">Files</ResizablePanel>
  <ResizableHandle label="Resize files" with-handle />
  <ResizablePanel :min-size="25">Editor</ResizablePanel>
</ResizablePanelGroup>
```

Import the tags from `@alma-tokens/ds-vue` and bind `output` to a string and `sizes` to a percentage array such as `ref([35, 65])`. Set a height on vertical groups. Nest a group in a panel to split a second axis. The two-panel `Resizable` wrapper supports `#first`, `#second` and an optional `#handle`. Keyboard users can use arrows, Shift with arrows, Home and End. Existing `Trace :steps` and `CodeBlock :code` consumers retain their data-driven rendering.

## Examples

```sh
pnpm dev:examples    # http://127.0.0.1:5180
pnpm build:examples
```

The workbench demonstrates the two AlmaTokens Figma layouts. Open [the ignore-file example](http://127.0.0.1:5180/) or [the package-manifest example](http://127.0.0.1:5180/?example=package). Use Workspace to switch examples, find files, and run commands. Appearance and density are controlled through the workspace settings menu. Editor changes, chat responses, and terminal commands operate in a local demo workspace.

## Storybook

```sh
pnpm storybook        # http://127.0.0.1:6006
pnpm storybook:build  # packages/ds-vue/storybook-static
pnpm --filter @alma-tokens/ds-vue exec playwright install chromium
pnpm storybook:test   # Browser interaction tests in both themes
```

The catalog uses `packages/ds-vue`. Use Theme to switch between light and dark, Controls to edit props, Docs to read the API, and Accessibility to inspect audit results. Stories live next to their components under `packages/ds-vue/src/**/*.stories.ts`.

Components are grouped under `actions`, `data-display`, `feedback`, `forms`, `layout`, `motion`, `navigation`, `overlays`, `surfaces`, and `templates`. Contracts live in `src/contracts`. The Button API exposes independent `intent`, `treatment`, `prominence`, `size`, `radiusStrategy`, `insetInlineStart`, `insetInlineEnd`, and state controls. Set selection with `pressed`. Hover and focus follow native browser behavior. Message, Text, Icon, Surface, and interactive controls expose a boolean `disabled` prop.

### Vue motion

The default Vue driver loads **Motion Mini** on demand after mount. No plugin setup is required. To keep the application on CSS, install the plugin before mounting. A boolean, Vue ref or getter selects the driver for that app.

```ts
import { createApp, ref } from 'vue'
import { createAlmaMotion } from '@alma-tokens/ds-vue'
import App from './App.vue'

const enabled = ref(false)
createApp(App).use(createAlmaMotion({ enabled })).mount('#app')
// Set enabled.value = true to switch to Motion at runtime.
```

Import `MotionProvider` from the same package for a subtree. The nearest provider wins, including for teleported children. It adds no DOM wrapper.

```vue
<MotionProvider :enabled="false">
  <SegmentedControl v-model="choice" :items="options" label="View" />
</MotionProvider>
```

Motion drives the selection indicator in SegmentedControl, the Switch thumb, AnimatedContainer resizing, PageTransition, Spinner, indeterminate ProgressBar and Beam. CSS handles interpolation until the driver is ready and if the chunk fails or the Web Animations API is unavailable. Starting in CSS-only mode skips the driver download. Vue still measures layout and manages component state. AnimatedContainer also supports a local `driver="css"` override. Color feedback, content fades and Ark UI presence animations use CSS in either mode so Ark can observe exit completion.

System reduced motion takes precedence over both drivers. Infinite effects become static and direct interactions remain immediate. The preference is observed while components are mounted.

Both drivers read the Vue profile’s `--alma-motion-pattern-<family>-<phase>-duration` and `-easing` properties. Override the role on the component or a containing element. Use ms or s for duration and linear or cubic-bezier for matching curves across drivers.

```css
.editor {
  --alma-motion-pattern-selection-move-duration: 150ms;
  --alma-motion-pattern-selection-move-easing: cubic-bezier(0, 0, 0.2, 1);
}
```

Use **Motion** or **CSS only** in the Storybook toolbar. Run `pnpm --filter @alma-tokens/ds-vue test:motion` for the browser checks.

### Button padding

In **Editor → Product DS** or **Editor → UI Kit → Button → Properties**, set `insetInlineStart` and `insetInlineEnd` independently. Each edge follows the text direction. Choose `default` for the size’s regular `paddingInline` or `insetVertical` to match `paddingBlock`. Both edges start at `insetVertical` to preserve existing layouts. Density changes update both values.

For a leading icon with regular spacing after the label, use

```vue
<Button inset-inline-start="insetVertical" inset-inline-end="default">
  <template #leading-slot><PlusIcon /></template>
  Add
</Button>
```

The standalone Vue profile provides minimum vertical insets of 3, 4 and 6 px for sm, md and lg respectively because its default Control block padding is zero. A nested control with harmonic radius uses the inset of its own slot.

Use `<Button as="div">` to group a label with a nested button. The inner button handles its own presses and keyboard activation. Clicking the label or a decorative icon still reaches the outer handler.

### Harmonic control radius

Use `radiusStrategy="harmonic"` on a control inside the leading, label or trailing slot of another control. The nested radius follows the parent geometry, including density and Foundation changes. The calculation uses the smaller of the parent's inline inset and half the difference in control heights. A capsule parent's effective radius is limited to half its height. Controls outside a parent context use their system radius.

```vue
<Button as="div" size="lg" intent="neutral" treatment="subtle" aria-label="Collection actions">
  Collection
  <template #trailing-slot>
    <Button size="sm" intent="action" treatment="solid" radius-strategy="harmonic">
      Edit
    </Button>
  </template>
</Button>

<Input size="md" aria-label="Collection name">
  <template #trailing-slot>
    <Button size="sm" intent="action" treatment="transparent" radius-strategy="harmonic">
      Clear
    </Button>
  </template>
</Input>
```

The Foundation and archetype tokens feed `--alma-control-radius-base`, `--alma-control-height` and `--alma-control-inset`. Slot boundaries inherit the resolved parent radius, height and inset. The child resolves `--alma-control-radius` as `max(0, parent radius − inner inset)`. The same strategy also works through the Input wrappers, Select, IconButton, Toggle, SplitButton, SegmentedControl and other rounded control surfaces.


The **UI Kit → Code** preview follows the selected component. Its Component, Styles and Related tabs display the original Vue source, imported SCSS, shared styles and local contract files. Large files are loaded on demand and can be searched, paged and copied in full.

The **Templates** section includes `LoginForm` and `RegistrationForm`. The host application handles `@submit` and passes `pending`, `error`, or registration `success` to display the result. The `provider` and `footer` slots accept an external sign-in button and links to application documents.

ColorPicker supports HEX and RGB input, HLS and RGB surfaces, opacity, and horizontal layout. ColorInput shares the picker and preserves partial values during editing.

`Code` uses PrismJS with shared code typography, a filename or language header, a copy action and an optional highlighted line. Use `title`, `lineNumbers`, `startLine`, `activeLine` and `copyCode` for file and paginated output previews. `CodeBlock` delegates to the same component. `inline` displays compact references without figure chrome. In **Themes → Alma → modules**, enable **Code Colors** to edit `theme.modules.code` for Light and Dark with a live language preview. The module is shared with AlmaFrost. Use the right menu to show all colors, **Surface** or **Syntax**. Remove a row to exclude that token from both modes and inherited syntax themes. **Removed tokens** lets you restore it with its saved values. Disabling the module excludes the entire palette from generated tokens and keeps your edits. The runtime and exports use the `--alma-color-extension-code-syntax-*` token family.

In **Themes → Alma → extends**, choose a parent in the right sidebar under **UI themes** or **Syntax themes**. Select **Create child theme**, name it and override only the colors that should differ. **Save theme** adds it below its parent. Select the child to create another level. **Source** shows which theme supplies each color. To restore inheritance, choose **Edit**, open the color picker and select **Reset to inherited**. Use **Open theme scopes** to assign the theme to a root or container.

In **Themes → Alma → default**, choose **Light** or **Dark** in the sidebar. The copy button next to a theme opens an editable snapshot of its effective key colors. Give the copy a name and choose **Save theme**. A copy of Dark keeps Dark as its base. Future keys follow the base, and **Reset to inherited** reconnects an individual key. These UI themes are shared across appearance families. Assign them with **Open theme scopes**. Only custom themes can be deleted. If one is in use, select a replacement first.

Choose **Color**, **Semantic**, **Effect** or **Gradient** in the creation form. Switching type keeps the name until you add the token. Gradients have shared layers and states across modes. In **extends**, choose **Add section**, name it and create a group. Create tokens there or use **Manage tokens** to include existing ones. Groups contain references, so renaming or deleting a group or section preserves its tokens. Editing a token updates every group containing it.

In **Themes → Alma → extends → Custom roles**, use **Add channel** to add Background, Foreground, Border or Effect. When only one channel is available the button names it directly. The theme selector switches static roles, interactive states, key colors and effects together. Turn on **Interactive** to edit Default, Hover, Pressed, Focused, Selected and Disabled in the active mode. Color channels have independent opacity controls. The preview shows text on a swatch only when Background and Foreground are paired. **Add nested role** copies the current channels and state settings.

In **Themes → Alma → default → Meta → Effects**, create a Shadow, Glow or Blur. Set Light and Dark values independently. Shadows and glows use a color role, opacity, blur and spread. Shadows also have X and Y offsets. Blur applies a CSS filter to the sample. Renaming a label keeps its reference stable.

In **Surface → Setup → Tokens**, choose **Add Effect** for the selected intent, treatment and prominence. Select a Meta effect in Default. Other states can inherit Default, select a different effect or use **None**. In **Elevation**, each level selects a shadow. The three built-in `meta.effects.shadow` entries multiply the corresponding Foundation depth by the configured X, Y, blur and spread factors and retain the level’s shadow color. New effects use pixels.

The token document exposes the versioned `effects` library and bindings. When effects are authored, the DTCG package includes `effects.json` and resolved documents include `org.alma.effects`. CSS and SCSS export separate shadow and filter variables, such as `--alma-effect-surface-action-solid-low-hover-shadow` and `--alma-effect-surface-action-solid-low-hover-filter`. Apply them to `box-shadow` and `filter` respectively.

**Themes → Alma → default** opens the archetype editor. The page toolbar also selects composition mappings, semantic opacity roles, component appearance and relationships. In Surface, **Global Settings** follows **Setup**. The Alma Solid Hover offsets are +1 for Background, +3 for Foreground and −3 for Border.

In **Surface → Global Settings → Opacity**, set **Root** for each state of Solid, Subtle or Transparent. Root starts at `opacity/100` and applies once to the whole surface, including text, border and effects. For example, setting Transparent Hover to `opacity/40` changes `--alma-opacity-surface-transparent-hover-root` while preserving each color’s opacity. The setting is shared across intents, prominence levels and appearances. Interactive custom roles use Solid. Root has no tone offset.

Input and its aliases support `size="sm"`, `size="md"` (default), and `size="lg"`. The small variant uses a compact 30px height and 4px radius at standard density.

`SearchInput` shares the Input surface and control size across editable searches and search-dialog triggers. Use `v-model` for entry, `trigger` for a native activation button, and `shortcut` for the keyboard hint. `SearchField` adds a clear action using the same component.

Import the static runtime profile from `@alma-tokens/tokens/css`. Project configuration and generator output are managed by the editor. Button and InteractiveCard facet values live with their contracts and styles in `packages/ds-vue`.

The shared Vue DS CSS namespace is configured by `$prefix` in `packages/tokens/scss/_prefix.scss`. Change the lowercase prefix and run `pnpm build:web` to regenerate the runtime CSS, the Vue `dsPrefix` export, and the application. The design system styles are available through `@alma-tokens/ds-vue/styles.scss` and `@alma-tokens/ds-vue/styles.css`. Consumer SCSS can import `@alma-tokens/tokens/scss/prefix` and interpolate `$prefix` using `#{$prefix}`.

The public runtime naming contract (naming schema 3.0.0) uses `--alma-color-palette-blue-500`, `--alma-color-role-accent-500`, `--alma-color-surface-accent-solid-high-default-bg`, `--alma-sizing-archetype-control-md-height`, and `--alma-typography-body-md-fontsize`. Appearance names place the channel last. Surface uses `--<prefix>-color-surface-<intent>-<treatment>-<prominence>-<state>-<channel>`, with `bg`, `fg` and `border` as its channels. ThemeBuilder's public CSS, SCSS, DTCG and TypeScript exports use this same terminology. CSS, SCSS and TypeScript exports include the selected default appearance and density along with explicit appearance, density and platform scopes.

### Runtime scopes

```html
<section data-theme="dark" data-density="compact">
  <section data-theme="light" data-density="comfortable">
    <button>Action</button>
  </section>
</section>
```

The Vue runtime defaults to Light and standard density. Explicit Light/Dark and default/compact/comfortable boundaries rebind their dependent aliases, including nested resets. Responsive typography uses the configured medium breakpoint and inherits through theme boundaries. An explicit density controls geometry independently. The ThemeBuilder export also provides its declared platform contexts.

Set palette, color-role, opacity or semantic appearance overrides on an element with `data-theme`. For example, declare `--alma-color-modal-bg` on the Dark section to change its Dialog background through the inherited component contract. Set geometry foundation or archetype overrides on an element with `data-density`. Component-specific overrides can be set directly on an instance where the component consumes that contract. Arbitrary descendants without a scope can override a directly consumed property. Rebasing an inherited dependency chain requires an explicit scope.

Teleported overlays render within the nearest declared theme, density, platform or viewport boundary and inherit its variables. At document level the portal uses the body. Local portal boundaries should avoid clipping or transformed containers when overlays need viewport-level positioning. The Vue DS uses native CSS scope rules for authored component appearance overrides and relative CSS color expressions. Chromium is the browser exercised by the project CI.

The Vue profile is authored in `packages/tokens/scss/runtime/vueProfile.source.scss`. The build generates the scoped CSS and SCSS from that profile. Run `pnpm --filter @alma-tokens/ds-vue test:runtime` after installing Playwright Chromium to exercise real computed styles, scope resets and local overrides.

Generated audit reports can be stored locally in `reports/` and are ignored by Git. The runtime migration reference is tracked for the audit and browser test scripts.


### Vue theme presets

Open **Config → defineTheme**. Choose the base theme, edit the fonts and seed colors, then select a palette for each role. These edits use the project's shared settings. **Extends** adds roles and tokens to the Vue preset. Enter a literal such as `8px` or a reference such as `$color.role.promo.500`. Copy `alma.theme.ts` and pass its named export `almaTheme` to `AlmaThemeProvider`. The preset also includes supported Product DS defaults, materials, gradients, assets and background bindings. Use **Export** for the complete token system.

```ts
import { defaultTheme, defineTheme } from '@alma-tokens/ds-vue/theme'

const productTheme = defineTheme({
  name: 'Product',
  base: defaultTheme,
  font: { sans: 'Inter', mono: 'IBM Plex Mono', baseSize: 16, scale: 1.25 },
  colors: { lime: '#D7F75B', ocean: '#245AC4' },
  roles: { accent: 'lime', action: 'ocean' },
  extends: {
    roles: { promo: 'ocean' },
    tokens: { 'brand.gap': '8px', 'brand.ink': { path: 'color.role.promo.500' } },
  },
})

const violetTheme = defineTheme({
  name: 'Violet',
  base: productTheme,
  colors: { ocean: '#7444C0' },
})
```

`base` accepts `defaultTheme`, `almaFrostTheme` or a previously defined theme. Changing `ocean` regenerates its scale and updates both `action` and `promo`. HCT is the default. Set `colorProfile` for the theme or use `{ hex: '#245AC4', algorithm: 'oklch' }` for one seed. Explicit `tokens` override generated values and mode overrides take precedence. The browser resolves `var(--alma-brand-ink)` within the provider. Load the chosen font files in your application. Display and heading follow `sans` unless specified separately.

Copy [alma.theme.ts](packages/ds-vue/src/storybook/theme/alma.theme.ts) next to your Vue component. The **Foundations / Theme presets** story uses this same file. In a Vue 3.5 project with Vite, the Vue plugin and Sass, the main DS import loads the runtime profile and component styles once. Omit separate imports of `styles.css`, `styles.scss` and the tokens CSS.

```ts
import { defaultTheme, defineTheme, token } from '@alma-tokens/ds-vue/theme'

export const brandTheme = defineTheme({
  name: 'brand',
  base: defaultTheme,
  defaults: { control: { size: 'md' } },
  tokens: {
    'color.role.accent.650': token('color.palette.blue.500'),
    'color.surface.accent.solid.high.default.bg': token('color.role.accent.650'),
    'color.surface.accent.solid.high.default.fg': '#090B13',
  },
  modes: {
    dark: { tokens: { 'color.role.accent.650': '#91A7FF' } },
  },
  components: {
    Button: { defaults: { intent: 'accent', treatment: 'solid', prominence: 'high', radiusStrategy: 'full' } },
    IconButton: { defaults: { treatment: 'subtle' } },
    Input: { defaults: { treatment: 'subtle' } },
  },
})

export const editorTheme = defineTheme({
  name: 'editor',
  base: brandTheme,
  defaults: { control: { size: 'sm' } },
  components: { Button: { defaults: { radiusStrategy: 'system' } } },
})

export default editorTheme
```

```vue
<script setup lang="ts">
import { AlmaThemeProvider, Button, Input, defaultTheme } from '@alma-tokens/ds-vue'
import { brandTheme, editorTheme } from './alma.theme'
</script>

<template>
  <Button>Alma</Button>
  <AlmaThemeProvider :theme="brandTheme" as="section">
    <Button>Сохранить</Button>
    <AlmaThemeProvider :theme="editorTheme" mode="dark" density="compact">
      <Button>Запустить</Button>
      <Button size="lg" intent="danger">Удалить</Button>
      <Input aria-label="Название" />
      <AlmaThemeProvider :overrides="{ components: { Button: { defaults: { size: 'md' } } } }">
        <Button>Подтвердить</Button>
      </AlmaThemeProvider>
      <AlmaThemeProvider :theme="defaultTheme">
        <Button>Alma in compact dark mode</Button>
      </AlmaThemeProvider>
    </AlmaThemeProvider>
  </AlmaThemeProvider>
</template>
```

`defineTheme({ name })` inherits Alma. Each preset inherits from one immutable base. Older presets using `extends: parentTheme` still work. A provider selects its complete `theme` or the nearest injected theme, then applies `overrides`. Extract local patches with `satisfies AlmaThemeOverrides`. Omitted and undefined fields inherit, references replace a whole leaf, and null is invalid. Names are labels and may repeat.

The UI Kit picker, component overrides, project import and export, and `defineTheme` check the token family of each reference. For example, a corner radius accepts `radius/3` or a control radius alias. A `sizing/3` or `spacing/3` reference fails even if it resolves to the same pixel value. In theme code, use `token('sizing.archetype.control.sm.radius')` to reference another control radius.

| Priority | Source |
| --- | --- |
| 1 | Explicit prop, including the legacy Button variant when the corresponding modern prop is absent |
| 2 | Closest explicit component default on the same path |
| 3 | Inherited `defaults.control.size` for Button, IconButton and Input |
| 4 | Built-in component fallback |

An explicit parent Button size wins over a child control size. Setting a prop default selects a variant. Changing `sizing.archetype.control.md.height` to `'40px'` changes geometry for consumers of that token, including explicitly sized instances. Density calibrates the selected size.

| Component | Theme axes | Built-in defaults |
| --- | --- | --- |
| Button | intent, treatment, prominence, radiusStrategy, size (sm through xl), insetInlineStart, insetInlineEnd | accent, solid, high, system, md, insetVertical, insetVertical |
| IconButton | intent, treatment, prominence, radiusStrategy, size (xs through xl) | action, transparent, high, system, md |
| Icon | size (sm, md, lg) | md |
| Input | intent (primary, plain, accent), treatment (solid, subtle, transparent), prominence (low, medium, high), size (sm, md, lg) | primary, solid, low, md |
| Badge | intent (accent, success) | accent |
| Group | orientation, gap, widthStrategy | vertical, md, fill |

`Input`, `InputGroup` and `InputOTP` share `InputSurfaceProps` and inherit the Input theme defaults. The Vue package exports `InputProps`, `InputIntent`, `InputTreatment`, `InputProminence`, `InputSize` and `InputHandle`. Use the `control` slot to supply a managed native field. The default slot of `InputGroup` provides `inputProps` for adjacent fields. Without that slot it renders a single Input with optional leading and trailing content.

```vue
<InputOTP v-model="digits" label="Verification code" :length="4"
  intent="accent" treatment="subtle" prominence="medium" @complete="verify" />
```

The OTP model is an array of strings. The `complete` event sends one string, preserving leading zeros.

The common size set is sm, md, lg. Debug requires high prominence. Only visual defaults are configurable. Legacy Button calls keep their original render path. Use an explicit intent or treatment to select the surface contract.

**Tokens.** The [generated Vue keys](packages/tokens/themeProfile.ts) cover `color.palette.*`, `color.role.*`, `color.surface.*` (bg, fg, border) and `sizing.archetype.control.{sm,md,lg}.{height,minheight,gap,radius,paddinginline,paddingblock}`. Control also exposes `sizing.archetype.control.{sm,md,lg,xl}.minwidth`. In **Geometry → Control**, the **Min Width** row defaults to `sizing/wide` (136px) for all densities. Each cell can reference a different sizing token. Use HEX, numeric OKLCH with optional alpha, `transparent`, non-negative pixel strings or `token(path)` of the same kind. Other ThemeBuilder families are outside this API. All base patches merge before light or dark patches. A parent dark override survives a child's base change. References use the final graph. A changed surface leaf selects that semantic binding for the corresponding Button facet. Other states retain their Figma bindings unless they share a changed dependency. Check contrast for each state when choosing new colors.

**Inspection and rendering.** The pure TypeScript `@alma-tokens/ds-vue/theme` entry works in build scripts and SSR. `useAlmaTheme()` from the main entry returns readonly computed refs for `theme`, effective `components`, and the requested provider `mode` and `density` (undefined when inherited from HTML). Inspect `theme.value.overrides` for explicit fields or call `editorTheme.value('color.role.accent.650', 'dark')` for a CSS expression.

The provider renders a div by default. Choose a container tag using `as`. Token patches use a local style element, native CSS `@scope` and container style queries. Use a browser supporting both and allow the inline stylesheet in your style policy. Scoped portals target the nearest boundary. A nested reset retains the surrounding mode and density. Omit either axis to follow HTML boundaries, responsive styles and the existing `useTheme()` controller. An explicit `system` renders light through hydration and follows the OS after mount without storing a preference.

**Adding a component.** In `packages/ds-vue/src/contracts/visual.ts`, add its visual axes and built-ins, derive the prop types from `Visual`, and add the effective defaults in `src/theme.ts`. Opt into control size only for a compatible contract. Read computed defaults in the SFC after explicit props, keep behavior in the component, and test the original DOM, prop removal, nested overrides and computed styles.

### Optional Tauri 2 runtime

Alma's Vue components keep their existing contracts. `@alma-tokens/ds-vue/tauri` adds read-only native runtime integration to a Vue 3.5 application. The framework-independent adapter owns host detection, current-window events and DOM attributes. Vue exposes that state through an app-local plugin and the existing theme resolver. `@alma-tokens/ds-vue/runtime` provides the same browser adapter, types and Vue integration for custom or simulated hosts without importing any Tauri API.

The main Vue entry point and normal web builds require only the existing Vue dependencies. The Tauri entry point uses the two optional peer dependencies below, tested with `@tauri-apps/api` 2.13.0 and `@tauri-apps/plugin-os` 2.4.0. Install them in an application that opts into the native entry point.

```sh
pnpm add @tauri-apps/api@^2 @tauri-apps/plugin-os@^2
```

In an existing Tauri 2 project, run `pnpm tauri add os` to add and register the OS plugin. The equivalent Rust builder registration is `.plugin(tauri_plugin_os::init())`. See [Tauri OS Information](https://v2.tauri.app/plugin/os-info/).

```ts
import { createApp } from 'vue'
import { createAlmaTauri } from '@alma-tokens/ds-vue/tauri'
import App from './App.vue'
import '@alma-tokens/ds-vue/runtime.css' // after the DS styles

createApp(App)
  .use(createAlmaTauri({
    platform: 'auto',
    syncTheme: true,
    syncWindowState: true,
    syncProfile: true,
    profiles: { macos: 'desktop', windows: 'desktop', linux: 'desktop', ios: 'mobile', android: 'mobile' },
  }))
  .mount('#app')
```

The existing `@alma-tokens/ds-vue` component imports supply their normal styles. The optional `runtime.css` contains generated geometry foundations and host layout utilities. The example can also run in an ordinary browser. For a runnable Vue frontend in this workspace, use `pnpm --filter alma-examples dev:tauri` (port 5181) or `pnpm --filter alma-examples build:tauri`. The latter produces `apps/examples/tauri/dist/index.html`. In a Tauri host configured in `apps/examples/src-tauri`, the corresponding `build.devUrl` is `http://localhost:5181` and `build.frontendDist` is `../tauri/dist`. Set the build commands to the example scripts. The regular workbench example retains its original entry point. Storybook's **Foundations / Runtime / Tauri** story simulates the five operating systems and web with editable theme, focus and density controls.

```ts
import { useTheme } from '@alma-tokens/ds-vue'
import { useAlmaRuntime } from '@alma-tokens/ds-vue/tauri'

const runtime = useAlmaRuntime()
const { themeMode, resolvedTheme, setThemeMode } = useTheme()
const { platform, systemTheme, isFocused, isMaximized, isFullscreen,
  scaleFactor, isTauri, isReady, profile } = runtime

setThemeMode('system')
```

`runtime.state` contains `runtime` (`web` or `tauri`), `platform` (`macos`, `windows`, `linux`, `ios`, `android` or `unknown`), `systemTheme` (`light`, `dark` or `null`), `focused`, `maximized`, `fullscreen` and `scaleFactor`. Boolean and scale values are nullable when unavailable. `isReady` indicates completion of initialization, including partial capabilities. Consumers receive readonly reactive state, with independently scoped instances for each app and window. The native entry uses the official `isTauri()` check, queries the current window and subscribes to theme, focus, resize and scale events. Geometry queries are coalesced during resize. Each listener is released on disposal, unmount or HMR, including listeners that resolve after disposal. See the [Tauri window API](https://v2.tauri.app/reference/javascript/api/namespacewindow/) and [runtime detection](https://v2.tauri.app/reference/javascript/api/namespacecore/).

| Option | Behavior |
| --- | --- |
| `root` | Existing HTMLElement or getter returning an element, defaults to `document.documentElement`. Supply the scoped element before installation. |
| `platform` | `auto` or explicitly chosen OS, with unsupported OS normalized to `unknown`. |
| `syncWindowState` | Defaults to `true`. Set `false` for theme and profile integration alone. |
| `syncProfile` | Defaults to `true`. Set `false` to retain the app's platform/profile scopes. |
| `profiles` | Optional OS-to-profile mapping, using the existing Alma profile identifiers. |
| `profile` | Explicit profile, takes priority over automatic mapping. |
| `syncTheme` | Defaults to `true`. Set `false` when the host already manages its appearance separately. |
| `theme` | Explicit `light`, `dark`, `system` or configured custom appearance. An existing root `data-theme` is an explicit selection unless this option is supplied. |
| `appearances` | Map of exported custom appearance IDs to their Light/Dark color mode, e.g. `{ 'brand-dark': 'dark' }`. Load the corresponding authored theme CSS. |
| `defaultThemeMode`, `defaultAppearance` | Initial preference (defaults to system) and fallback appearance when the system preference is unavailable. |
| `storageKey` | Defaults to `alma.theme-mode` for the document, disabled for local roots. Pass a custom key for scoped persistence or `null` to disable it. |

The Vue plugin provides the same `useTheme()` API used by web applications. Initialize the plugin before mounting Vue and use `useTheme()` within the app to share its controller. The explicit application theme (including explicit system mode) takes priority over the saved/user selection, then the operating system preference and the configured fallback. `runtime.theme?.setThemeOverride(null)` releases an application override. `runtime.theme?.setAppearance('brand-dark')` selects a configured custom theme, and `runtime.theme?.resolvedAppearance` exposes its selected identifier. Media changes resolve only through the system preference, and the controller writes the existing `data-theme` and `color-scheme` without regenerating tokens. In web and when native theme APIs fail, it uses `prefers-color-scheme`. A scoped theme restores the previous attribute and color scheme on disposal.

The adapter writes `data-alma-runtime`, `data-alma-platform`, `data-alma-system-theme`, `data-alma-window-focused`, `data-alma-window-maximized`, `data-alma-window-fullscreen` and `data-alma-window-scale-factor`. It omits unavailable window attributes and restores previous attribute values on disposal. Its resolved profile is exposed as `data-alma-foundation-profile`. The existing `data-platform` represents the corresponding platform carrier. Desktop OSes select `desktop`, and iOS/Android select `mobile` by default. Web remains on the existing Vue profile unless configured. The optional CSS is produced by the same Foundation generator and rebinds dependent geometry aliases for `web`, `desktop`, `mobile`, `hmi` and the bundled `desktop-modern-ide` baseline. It retains the independent `data-density` scope. The specialized profile `android-material3` has a different vocabulary and needs its authored profile export. The existing Vue stylesheet's compiled responsive typography breakpoint remains part of that stylesheet. Applications can supply their own prebuilt profile and appearance exports using the same attributes.

The optional stylesheet also provides `alma-runtime-safe-area`, `alma-runtime-system-font`, `alma-runtime-window-status` and `alma-runtime-scrollbar` classes for host layout, with the configured CSS prefix. It uses existing semantic roles for inactive status and scrollbar colors, native system font fallback, safe area environment variables and forced-colors focus. Existing component recipes, hover, keyboard focus, native pointer/hover media queries and reduced motion rules continue to apply across all platforms. Density and input modality are independent of the detected OS.

For a non-Vue host, use `createTauriRuntimeAdapter(options)` from `/tauri`, or `createRuntimeAdapter(options, source?)` from `/runtime`. Call `await adapter.start()`, read `adapter.state`, subscribe with `adapter.subscribe((state, ready) => ...)` and call the returned unsubscribe function plus `adapter.dispose()` when finished. A custom `RuntimeSource` receives a connection with `update`, `active`, `syncWindowState` and `addCleanup`. `createAlmaRuntime(options, source?)` and `createRuntimeContext(options, source?)` expose that same adapter to Vue without native dependencies. The adapter starts only in a browser. SSR imports and installs the plugin safely using per-app state. For consistent hydration, use the same explicit initial theme on both sides if the server renders theme-dependent markup.

#### Tauri capability

Grant the read-only permissions to the intended application window in `src-tauri/capabilities/alma-runtime.json`. Example for a window labeled `main`.

```json
{
  "identifier": "alma-runtime",
  "windows": ["main"],
  "permissions": [
    "os:allow-platform",
    "core:window:allow-theme",
    "core:window:allow-is-focused",
    "core:window:allow-is-maximized",
    "core:window:allow-is-fullscreen",
    "core:window:allow-scale-factor",
    "core:event:allow-listen",
    "core:event:allow-unlisten"
  ]
}
```

The OS plugin installer may add `os:default`. The `os:allow-platform` permission is sufficient for this integration. When `syncWindowState` is off, only the OS, theme and event permissions are needed. On mobile, omit the maximize/fullscreen permissions. The integration uses read-only native APIs. Window decorations and mutations remain under application control. See [Tauri core permissions](https://v2.tauri.app/reference/acl/core-permissions/) and [capabilities](https://v2.tauri.app/security/capabilities/).

#### WebView compatibility

The native host uses its installed WebView engine. The existing DS CSS needs a modern engine with OKLCH, relative colors, `color-mix()`, CSS custom properties, `@scope`, `:has()`, logical properties and dynamic viewport units. Sass compiles nesting in the existing build. Container queries and backdrop filters can be used where supported. The runtime layer feature-detects scrollbar styling with `@supports`, uses native safe-area environment variables with zero fallbacks, and preserves forced colors and reduced motion. JavaScript transpilation does not provide CSS color or cascade support. Older engines lacking relative colors or scoped styles require a separately calibrated compatibility profile and are outside the current modern CSS target. The application can check `CSS.supports('color', 'oklch(from red l c h / 0.5)')`, `CSS.supports('selector(:has(*))')` and `'CSSScopeRule' in window` in a WebView before deploying to older systems. See [Tauri WebView versions](https://v2.tauri.app/reference/webview-versions/) and [MDN CSS scope](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@scope).

| Host | Engine | Runtime capabilities | Validation |
| --- | --- | --- | --- |
| Web | Modern browser | Browser theme, optional explicit profile, native window values unavailable | Browser fallback and mocked runtime tests |
| macOS | WKWebView | OS, theme, focus, scale, maximized/fullscreen via resize events | Mocked, native host pending |
| Windows | WebView2 | OS, theme, focus, scale, maximized/fullscreen via resize events | Mocked, native host pending |
| Linux | WebKitGTK | OS, theme and window state where compositor/WebView supports them | Mocked, native host pending |
| iOS | WKWebView | OS, theme, focus and scale where supported, desktop window states unavailable | Mocked, native host pending |
| Android | Android System WebView | OS, theme, focus and scale where supported, desktop window states unavailable | Mocked, native host pending |

Window state is best-effort if permissions or a platform capability are unavailable. The native window theme is the effective host theme, which may itself be overridden by the Tauri app. TitleBar, WindowControls, DragRegion, desktop menus/toolbars, StatusBar and system accent color are future integrations that can consume this runtime state. The existing runtime state is sufficient for these future component bindings.

Run `pnpm --filter @alma-tokens/ds-vue test:tauri:web-bundle` to verify the default web entry while all Tauri imports are blocked. Build the runtime CSS, optional sample and Storybook before running `pnpm --filter @alma-tokens/ds-vue test:tauri:browser`. The browser suite exercises the web fallback, Storybook simulation, component theme switching and nested profile scopes with Playwright Chromium and WebKit. Unit tests mock the official native API and exercise unavailable APIs, cleanup and SSR. Native Tauri windows require their own platform validation.


The SCSS recipes in `packages/tokens/scss/recipes` use `base` for size-independent properties and `size.md` for single-size geometry. The recipe model validates their canonical axes. The recipe tests also compile the archived Vue and SCSS consumers when the local archive is available at `packages/.ds-vue-legacy`.

Use the public exports from `@alma-tokens/ds-vue` when migrating older components. Set `intent`, `treatment`, and `size` on Button, `color` on Text, and `v-model:open` on Dialog. Use Menu for commands and Select for choosing a value.

| Legacy component | Current component |
| --- | --- |
| `Divider` | `Separator` |
| `Modal`, `ModalHeader`, `ModalFooter` | `Dialog` with `title`, `description`, and a `footer` slot |
| `ControlGroupHeader` | `GroupHeader` |
| `NoticeSheetHeader` | `NotificationSheetHeader` |
| `Nottice`, `Progressbar`, `ColorSwaatch` | `Notice`, `ProgressBar`, `ColorSwatch` |
| `Message` for status text | `Text` with `color` or `Alert` |

Storybook includes composed examples under Actions, Data Display, Feedback, Layout, and Overlays. ProgressBar displays indeterminate progress when `value` is omitted. OpacityInput displays a percentage and uses a ratio from 0 to 1 in its `v-model`.

## Using generators in another project

```sh
pnpm build:generators
pnpm --dir generators/colors pack
pnpm verify:generators
```

Each package includes an ESM bundle and standalone TypeScript declarations in `dist/`. Install the packaged generators from their `.tgz` files and use them in Node.js. `pnpm verify:generators` packs all four generators and checks their imports and types in an isolated Node.js project.

```ts
import { createColorConfig, generateColors } from '@alma-tokens/colors';
import { createFoundationSystemConfig, generateFoundations } from '@alma-tokens/foundations';
import { createTypographyConfig, generateTypography } from '@alma-tokens/typography';

const colors = generateColors(createColorConfig());
const foundations = generateFoundations(createFoundationSystemConfig({ profile: 'web' }));
const typography = generateTypography(createTypographyConfig('alma'));
```

Generators return plain data and can run again with a different configuration. The editor exports static DTCG JSON with token types, values, and references. Resolved values and CSS are available as separate exports.

Foundation sizing v6 aligns the active profiles at 4, 8, 12 and 16px for steps 1–4. Desktop and mobile retain their larger calibrated values at the subsequent steps. HMI also retains all larger sizes in its profile-specific inventory. Editable configuration v48 migrates previous sizing references and authored value overrides while keeping the semantic component identities stable.

The **Colors → Generation method** selector applies one algorithm to every seed. New Alma projects and `createColorConfig()` default to **HCT (MD3)**. It uses the Material Color Utilities HCT solver with linear tone offsets on either side of the original seed at step 500. Select **OKLCH (linear)** to use Alma's previous lightness curve. Both produce the same token identities and shared steps, with white at 0 and black at 1000. Previous palette curves remain readable in saved configurations.

In **Colors → Name**, choose an existing seed name or type it to link roles to the same palette. A chain icon identifies each linked role. Editing the seed color updates every linked role. Enter a new name to give one role an independent copy of the current seed.

The Colors editor uses one shared `colors.steps` array for every seed palette and its generated color roles. Select a scale in **Colors → Setup → Scale steps**. The two Step 50 options cover 0 through 1000 in increments of 50 (21 tones) or include 25 and 975 as well (23 tones). Surface state offsets count positions on the selected scale, so one step darker from 600 lands on 650 with either option. The Alma default uses the extended inventory (including 25 and 975). Every scale includes pure white at 0 and pure black at 1000. Older per-seed scales migrate to a common superset. Imported sampled intermediate tones retain their authored values.

Alma's active CSS and SCSS runtime uses OKLCH palette values and relative OKLCH expressions for opacity aliases. The public CSS, SCSS, TypeScript and DTCG exporters serialize generated colors in OKLCH. Editable seeds and the token graph retain their sRGB HEX representation for reproducible generation and contrast calculations. Use `hexToOklchColor` or `hexToOklchCss` from `@alma-tokens/colors` for the same conversion in other consumers.

For consumer exports (DTCG, Figma W3C tokens, CSS, SCSS, TypeScript and component recipes), **Export facets** lists the generated layers, families, archetypes, components, recipes, palette roles and semantic axes. Uncheck values to omit their tokens. Required alias and recipe dependencies are retained and counted in the selection. Token graph downloads contain the complete project configuration for round-trip import.

DTCG packages include `recipes/components.json` when the component layer is selected. It contains consumer recipe definitions, materialization settings, canonical token identities, and their public names. Recipes are included even when their optional concrete aliases are disabled. The resolved DTCG document stores the same metadata in `org.alma.component-recipes`. Token graph exports also include the recipes, and **Export → Component recipes** downloads the canonical recipe document separately.

### Export web styles

**Export → CSS** and **SCSS** download the global stylesheet with context selectors. For separate files choose **CSS → Web package (ZIP)**. Choose **Tokens only**, **Tokens + Themes**, **Recipes only**, **Selected components** or **Full Design System**. The default system is also built by `pnpm build:web` in `apps/alma-tokens-builder/dist/system`.

```css
@import "./tokens.css";
@import "./themes.css";
@import "./components/button.css";
```

```html
<section data-theme="dark" data-density="compact">
  <button class="alma-button" data-size="md" data-intent="accent"
          data-treatment="solid" data-prominence="high">Save</button>
</section>
```

Use `alma.css` for a single combined file. Individual component files require the corresponding tokens. Include any `overrides/<id>.css` after its component. For an independent UI library, load just the global files. The Vue standalone profile remains available from `@alma-tokens/tokens/css`.

Replace reads of legacy recipe variables with semantic references or the compiled classes. Put a measurement such as `--_alma-slider-progress: 37%` on its own `.alma-slider` instance. Read defaults and choices from `recipes/<id>.json`. See [architecture, compatibility and measurements](docs/architecture/recipe-css-compilation.md).

### Explore token dependencies

Run `node apps/alma-tokens-builder/scripts/tokenMap.mjs` at the repository root and open `reports/token-map/index.html` in a modern browser. The Russian-language map runs offline. It embeds the web build configuration, a copy with every registered component enabled under its declared policy, each system preset and the standalone Vue CSS profile. Each has a separate JSON file in the same directory. Regenerate the report after changing the sources.

Arrows point from a consumer to a source. For example, a Web Button with size md and system radius uses two different Control sizes.

```mermaid
flowchart LR
  H["Button · root.height"] --> BH["Button md height"] --> CH["Control md height"] --> S["Sizing by density"]
  R["Button · root.borderRadius"] --> BR["Button lg radius"] --> CR["Control lg radius"] --> F["Radius by density"]
  B["Button · root.background"] --> A["Button appearance"] --> M["Surface channel"]
  M --> C["Color role"] --> P["Palette"]
  M --> O["Surface opacity"] --> V["Foundation opacity"]
  T["Button · root.fontWeight"] --> L["label-md / font-weight"]
```

Choose an appearance, density, platform and viewport before following links. In JSON, `nodes[id].cases` overrides `base` by axis. Vue uses `cssCases` keyed by theme, density and viewport. Each entry includes its expression and direct `refs`. The generator checks missing references and cycles per context. Pair counts across contexts deduplicate identical endpoints. Recipes and gradient references are separate from token pairs. The recipe inspector applies the [cascade below](#apply-a-component-recipe). A recipe's full `tokenRefs` inventory can include more tokens than its selected slot declarations use.

### Apply a component recipe

Recipe schema 2 adds `styles` to each component, including definitions with materialization disabled. Existing token identities and Semantic/Core 44 stay unchanged. Use `slots` for the visual parts, including `root`. A consumer supplies the markup, semantics, measurements and active states. Resolve each repeated item independently.

1. Start with `styles.defaults` and override the selected axes. Apply `base`, then `size[selection.size]`, then each matching `variants[axis][choice]`. Even a single-size recipe has a size entry.
2. Apply active `states` in `statePriority` order, lowest first. The last active state selects the color combination. A focused button can keep its outline while pressed.
3. Apply every matching `compoundVariants` entry in array order. All `when` fields must match. Merge `set` by slot and property, with later declarations winning. See [selectRecipeStyles](packages/tokens/recipeStyles.ts) for the reference implementation.
4. Resolve each `{token}` in the chosen appearance and density. In a canonical recipe `{token: "typography/label-md", field: "fontSize"}` reads one row field. Public packages reference an individual property token such as `label-md/font-size`. Use `publicNames` to locate that token. `tokenRefs` now includes `foundations` and `effects`. If a filter or disabled role removes a choice or declaration, `styles.partial` is true.

Values can also be literals, `{input}` measurements or `{op,args}` expressions. Arithmetic uses ordered operands in the current dimension unit. `linearGradient` takes a direction followed by color and position pairs. `strokePlacement: "inside"` paints inside the edge without changing layout. Apply `backdropBlur` to the background behind the surface. Motion durations use milliseconds. Set `motion` to `reduced` for reduced motion.

Supply `progress` as a clamped percentage, `depth` as a zero-based level and `selectedX`, `selectedY`, `selectedWidth`, `selectedHeight` in the indicator's local coordinates. Popovers use `referenceWidth` and `availableHeight`. The picker accepts `selectedColor` and `channelGradient`. For harmonic corners, pass the child `height`, `parentHeight`, `parentInset` and `parentRadius` capped at half the parent height. Without a parent, use the child's height and base radius with zero inset. `rootRadius` is the resolved container radius.

The Apple typography model maps small labels to `subheadline`, medium and large labels to `headline`, small body text to `footnote`, captions to `caption`, and regular body and code to `body`. Material 3 uses `body-sm` for captions and `body-md` for code. These two models lack a code row, so the picker’s hex label inherits the body font family. Advanced DS keeps the author's enabled roles.

The recipes describe the Builder's visual contracts. Icon binds width and height to the same size token and inherits its container’s foreground. Button uses the eight Core Surface intents. The Vue-only debug intent and legacy variants are outside that model. Tree and SplitView define portable layouts without corresponding Vue implementations. Vue still renders its own styles.

### Exchange W3C tokens with Figma

Open **Export → Figma · W3C tokens**. Export facets apply to each format. The files share Alma public paths such as `alma.color.palette.blue.500` and `alma.sizing.spacing.1`. Opacity numbers are ratios from 0 to 1.

| Format | Use |
| --- | --- |
| W3C DTCG 2025.10 · JSON | One appearance, density and platform. Ordinary aliases use `{path}`. Composed sRGB colors use [JSON Pointers](https://www.designtokens.org/tr/2025.10/format/) to the three fill channels and a separate opacity token. Keep this file to preserve both relationships. |
| Design Token Manager · JSON | One context for older readers. Dimensions and durations use strings such as `12px` and `120ms`. Colors use HEX or eight-digit RGBA HEX. Ordinary aliases remain references. Composed colors are rounded to 8 bits per channel. |
| Design Token Manager · All modes ZIP | The same compatibility format split into collection and mode files with a [collection manifest](https://github.com/style-dictionary/style-dictionary/discussions/1453). Extract the ZIP before choosing JSON files. |

To bring edits back, export W3C JSON from the plugin with the same Alma paths. In **Import → Sync Figma tokens**, choose the matching appearance, density and platform. Select **Compare JSON files** and provide a single tree, one file per collection, or the manifest together with the extracted mode files. Review the changes and skipped paths before applying. Repeat for other modes. Undo reverts the whole batch in one step.

Builder accepts editable Foundation values, intermediate palette samples, role bindings, semantic opacity references, compatible geometry references, typography calibration and platform targets. Light and Dark appearance bindings support separate fill and opacity edits. A flattened RGBA edit can retain its original fill when only alpha changed and the new alpha matches an existing opacity step. Changing a palette seed or generation method invalidates its samples. Shared calibrations and inherited values can affect more than one mode.

Unknown paths and unsupported edits are reported and skipped. Missing tokens remain unchanged. Conflicting identities, cycles or changes that cannot be reproduced block application. Use **Import → Replace editable system** with an Alma token graph to restore full generator settings.

Select themes for export using the checkboxes beside the theme names in **Themes** or in **Export**. Alma and AlmaFrost each include both Light and Dark. Custom appearances can be selected individually. All themes start selected and at least one must remain checked. The browser remembers this choice independently of the editor preview. CSS, SCSS, TypeScript, DTCG, Figma and generated contrast variants follow this selection. Token graph exports limit the generated variants and keep the full editable configuration for re-import.

By default, appearance exports include Alma Light/Dark, AlmaFrost Light/Dark and authored custom appearances. In the Alma Default preset, **Background opacity limit** starts at 80% for Alma and 40% for AlmaFrost in both Light and Dark. These limits apply to Surface treatments and background planes except Canvas, Track, Thumb, Indicator, Highlight and Scrollbar. More transparent states keep their original opacity. Set the three backdrop radii in **Foundations → Blur**. The defaults are `blur/1` (12 px), `blur/2` (16 px) and `blur/3` (24 px). Choose **None** in Backdrop blur to disable the filter. Changing the sizing scale leaves these radii unchanged. Older projects retain custom sizing references when no blur step has the same value. Configure each plane in Themes and the Surface treatment in Setup or Global Settings. Exports include background effect dimensions alongside colors. CSS also includes the corresponding filter expressions. Load the authored CSS after the bundled Vue profile and configure `appearances: { 'alma-frost-light': 'light', 'alma-frost-dark': 'dark' }` to select AlmaFrost with the runtime theme controller. Vue components apply backdrop filters inside `@supports` scopes. The selected WCAG strict policy applies to the existing appearances. Contrast reports record passing, failing, unchecked and exempt relationships.

In the **Themes** header, select the theme name to switch between Alma, AlmaFrost and custom themes. Select **Default** or **Extends** to switch sections, even when the sidebar is collapsed. The back and forward arrows restore both the theme and the section.

In **Themes → Alma → default**, choose **Key Colors** from the editor menu or open **Archetypes → META → Colors**. Each Surface intent starts with its Solid / Low template tone in Light and Dark. A key such as `theme.default.meta.color.action` has a color and an opacity for each mode. In Alma, **Accessibility → Focus Ring → Border** and **Indicator → Background** follow the Accent key’s color and opacity in both modes by default. Reset a local override to reconnect it. Open the info button beside a key to see where it is used and jump to a linked template. The preview shows one card per key in the selected appearance. To restore a template tone, open its color picker and choose **Reset to inherited**. The public CSS name for Accent is `--alma-color-meta-accent`.

Use `theme.color.accent` in authoring references. The editor saves the stable path `theme/default/meta/color/accent` even when you rename the display label. Use **Open key color** in the picker to jump to the definition. In a standalone export, `app.theme.color.accent` reads the root and `app.themeAt('article/playground').color.accent` reads a node’s effective UI theme. Each reports the role, step, reference and defining theme. The syntax domain has its own roles. Use **Export → Token graph** and **Import → Replace editable system** to preserve all editable color settings.

In the theme **Preview** panel, choose **Background** to see samples over Checker, Default, Page, View, Canvas, Card, Panel or Sidebar. Default uses the editor background. The selection is saved in this browser independently of the component editor and does not change exported tokens.

**Surface → Setup** shows both channels of the selected key. For Action they are `meta/action/color` and `meta/action/opacity`. The arrows beneath the selectors show the palette tone and opacity for the selected mode. Changing Low base opacity edits the shared key in the current mode. State opacity and the background opacity limit still apply. A manual color takes priority. Choose **Key Colors** in the reference picker to link an existing key, or **Create key color** beside a direct role to make and link a new one. For a Button that follows Accent exactly, select Accent / Solid / High, set **Base color scope** to **This prominence** and select Accent. Open **⋯** in the Background cell for each state. Set **Shift** to 1 for Hover and 2 for Pressed to follow the next two steps on the scale. Clear Shift to restore automatic generation.

In **Themes → Alma → default**, switch the **Archetypes** menu to **Theme scopes**. Select **Syntax → Create theme**, name it Midnight, choose **Night** under **Extends**, and save. Search the semantic roles to override individual colors. Select a composition, choose Root or a Container under **Apply to**, then click **Apply theme**. Compare **Root / Selected Container** to see the effective palettes. Code uses the Prism adapter for syntax roles. The viewport uses the syntax background while the toolbar and Copy use UI colors.

In Product DS, select a Container in Layers and edit **Theme scopes** in Properties. In **Facet map**, pick the Container as the **Pattern target**, open **Theme sources**, preview the change and apply it. **Inherit** follows the enclosing Container, **Local** uses a named theme, and **Root** follows the current application root even inside Local. Each domain resolves independently. Layers marks explicit assignments. Reset returns the domain to Inherit. Components using scoped teleport keep the owner’s themes at the closest scope boundary. Other portals inherit their destination’s variables unless the host forwards them.

Use **Export html** after a web build for an offline preview. The exported app element exposes `setRoot`, `setScope`, `colors` and `mount(otherElement)` for an independent copy. Use **Import pattern** to create a new Product DS instance with the host roots and the local theme dependencies. **Import assignments** restores bindings onto matching Container IDs. A composition restores root choices, while a pattern retains the destination roots. The destination supplies compatible Product DS base definitions, palette and built-ins. Resolve definition ID conflicts before importing. To transfer the complete editable system including shared colors and generator settings, use the Alma token graph.

Open **Themes → Alma → default → Archetypes** and choose **Text** or **Icon**. Builder generates Contrast, Primary, Secondary, Tertiary, Disabled and Inverse from the neutral scale for Light and Dark. It checks Inverse against Tooltip and inverse Popover, exempts Disabled and keeps the other levels distinct when enough tones pass. The existing Icon foreground remains available as Default. Choosing a reference overrides one role in the selected mode. Reset it in the reference picker to resume generation.

In **Themes** or **Validation**, set **WCAG strict** to AA or AAA and choose what to **Adjust**. Off checks AA and keeps the adjustment choice for later.

| Adjust | How Builder meets the selected level |
| --- | --- |
| Auto | Try generated foregrounds first. If needed, shift the local background tone for Surface, Card, translucent Tooltip or translucent inverse Popover. This is the default for existing projects. |
| Foreground only | Keep backgrounds fixed and adjust generated foregrounds. |
| Background only | Keep foregrounds fixed and choose the nearest passing tone from each generated local background’s palette. |
| White on Solid | Use white for generated Solid Surface foregrounds across intents, states and prominence levels. Adjust their backgrounds. Subtle, Transparent and other roles use Auto. |

Buttons and other components that reference the same Solid Surface tokens inherit the result. Strict preserves authored overrides and opacity. For example, the AlmaFrost Light opacity limit can keep white text below the required contrast even at the darkest palette stop. Open **Validation → Errors** to review failed and unchecked pairs across appearances. Select either token to edit it in the affected appearance.

Enable **Export → Contrast** to include a `-contrast` variant of every exported appearance in CSS, SCSS, TypeScript, DTCG, Figma and the token graph. The flag defaults to off. For example, select `data-theme="dark-contrast"` in CSS or choose that appearance for a single resolved JSON file. The variants inherit the current theme’s color overrides, typography and effects. They leave the default appearance, editable configuration and WCAG policy unchanged.

Each variant targets at least **12:1** for every active foreground/background pair in the contrast registry, including custom pairs. The exporter composites translucent colors over their declared backdrops and can make both colors opaque to meet the target. Inactive and explicitly exempt pairs are excluded. Unresolved or contradictory required pairs block contrast export. Colors used together outside the registry require a separate check.

## Optional standalone Material generator

```ts
import { generateMaterialTheme, exportMaterialJson, exportMaterialCss } from '@alma-tokens/md3';

const theme = generateMaterialTheme({ sourceColor: '#6750a4', variant: 'tonal-spot', contrastLevel: 0 });
const light = exportMaterialJson(theme, 'light');
const dark = exportMaterialJson(theme, 'dark');
const css = exportMaterialCss(theme);
```

The standalone package exports Material DTCG JSON and CSS for both modes. The Alma editor uses HCT only as a palette generation method within its own token system.

`adaptCoreTokensToMaterial(theme, bindings, { light, dark })` maps explicitly selected color tokens to MD3 roles. Each binding maps an MD3 role to a source token's `path/name`. The adapter rejects unknown roles, missing values, and ambiguous identities. `materialThemeToCoreTokens(theme, mode)` returns a shared token collection.

HCT and the standalone MD3 generator use [Material Color Utilities](https://github.com/material-foundation/material-color-utilities) version 0.3.0 under Apache-2.0. See `generators/colors/NOTICE` and `generators/md3/NOTICE`. The legacy `material` curve remains supported when loading older configurations. Other MD3 values follow the [color roles](https://m3.material.io/styles/color/the-color-system/) and [typography](https://m3.material.io/styles/typography/overview/) scales.

## Proposed Alma CLI

**Design specification for v1.** [`@alma-tokens/cli`](packages/cli) is currently a private workspace package with schemas, examples and contract tests. Run `pnpm --filter @alma-tokens/cli test` to verify them. The commands below describe the planned `alma` executable for Node.js 22.18+.

### From a preset to a release

Commit `alma.json` and the build definition. Review changes to authored settings and their effects on generated tokens before writing. Rebuild outputs from that same project in CI.

```sh
alma init --preset modern-ide
alma inspect --json
alma plan --patch packages/cli/examples/modernIde.patch.json --json
# After review, set PLAN_ID to data.planId from the plan.
alma apply --patch packages/cli/examples/modernIde.patch.json --if-plan "${PLAN_ID:?}"
alma check --fail-on contrast
alma build --config packages/cli/examples/build.json --out-dir dist/alma
alma build --config packages/cli/examples/build.json --out-dir dist/alma --check
```

For a Builder round trip, start with `alma init --from original.graph.json` and finish with `alma export graph --out edited.graph.json`. Import the latter in Builder. To try one change without writing, run `alma plan --set 'colors.seeds.accent=#635BFF'`.

### Commands and discovery

Use `alma --version`, `alma --help` or `alma COMMAND --help` without a project. Commands never prompt, access the network, search parent directories or read browser storage. Paths resolve from the working directory except build target paths. Project commands accept `--project FILE`, defaulting to `./alma.json`. A single `-` may replace one JSON input file for stdin, except for the project path and named sync files. Reject unknown options, extra arguments and repeated singleton flags.

| Command | Behavior and successful JSON data |
| --- | --- |
| `list presets \| profiles \| formats` | Return `items[]` with IDs, versions where applicable and supported options. Read the installed catalogs without a project. |
| `schema patch \| build \| result` | Print the bundled JSON Schema without a project. With `--json` return the schema itself in `data`. |
| `init [--preset ID \| --from FILE]` | Create the project exclusively. Return `project`, `revision`, `preset` and migrations performed. Default to `alma-default`. Other current presets are `modern-ide` and `ios`. |
| `inspect` | Return `revision`, config and Core versions, engine version, preset, Foundation profile ID and version, axis selections and choices, sources and patchable settings. Include migration status. |
| `list facets` | Return `items[]` with export facet IDs and values from this project's registry. |
| `tokens list [--filter FACET=VALUE]…` | Return `items[]` with stable ID, public name, type, owner and editability. Match any selected value within a facet and require all supplied facets. Sort by ID. |
| `tokens show ID` | Return identity, source path, provenance, authored reference, resolved value, active context and supported binding scopes. |
| `tokens trace ID [--reverse]` | Return `nodes[]` and `edges[]` from the token to its dependencies or, with `--reverse`, transitive dependents. Include all channels of composed values. Report cycles and missing targets. |
| `diff --against FILE [--fail-on breaking]` | Compare a baseline project or editable graph to the current project. Return authored `changes[]` and token additions, removals, type, reference, public name and resolved value changes by context. |
| `plan INPUT` / `apply INPUT [--if-plan ID]` | Preview or commit one complete edit. Return the reviewed changes and per-appearance impact described below. |
| `check [--contrast] [--fail-on POLICY]…` | Return counts by severity, contexts checked and contrast summaries. Validate every context even if the project currently selects only one. |
| `export FORMAT --out FILE [OPTIONS]` | Validate and render one artifact. Return its path, format, byte length, checksum and selection counts where applicable. |
| `build --config FILE --out-dir DIR [--check]` | Render multiple targets from one project revision. Return `revision` and `artifacts[]` in declaration order. |
| `generate ENGINE [--input FILE] --out FILE` | Run a standalone generator with its own defaults or JSON settings. Return engine name, version and artifact metadata. Works without a project. |

`tokens show`, `tokens trace`, single-context exports and Figma sync accept `--appearance ID`, `--density ID` and `--platform ID`. Omitted axes use the project selection. Match exact IDs, including custom appearances. Context flags never mutate the selection. Token arguments use registry IDs from `tokens list`. Public names can change with the export prefix.

### Project and migration contract

`alma.json` stores `{ "config": ... }` with the complete normalized `ThemeBuilderConfig` and resolved preset settings. The generated graph stays out of the project. Keep the config, semantic Core, Foundation profile, component contract and CLI schema versions independent. A CLI upgrade never reapplies a preset.

- Read `config` from an Alma project or graph. Also accept an editable Alma system with `sets.system.$extensions["org.alma.theme-builder"]` at export version `1.0.0`. Reject conflicting sources, missing editable settings, CSS, resolved DTCG and consumer ZIPs. Never overwrite the import source.
- Before normalization, enforce the Builder input limits of 64 MiB, depth 128 and 2,000,000 nodes. Reject malformed UTF-8, duplicate JSON keys, non-finite numbers, unsafe keys and unsafe identifier segments. Block future config or contract versions, unavailable profiles and unsupported Product declarations, including legacy locations. Preserve authored namespaces, opaque metadata, document variables, compatibility records and alias identities.
- `init --from` migrates a copy into a new project. For an existing old project, `inspect` reports required upgrades. Run `plan --migrate`, then `apply --migrate --if-plan ID`. Other project commands require a current schema. Report every schema transition and any data that cannot be preserved. Block lossy migrations. A new Foundation profile needs an explicit mapping of local values and references. In-place profile switches are outside v1.

### Editing and review

Choose exactly one input form for `plan` and `apply`. Use `--patch FILE` or repeated `--set PATH=VALUE` to edit settings. Repeated `--sync FILE` imports Figma changes. `--migrate` upgrades the project. Only `apply` writes an existing project.

Use the [v1 patch schema](packages/cli/schemas/patch.schema.json) and [Modern IDE example](packages/cli/examples/modernIde.patch.json) with `--patch FILE`. Flags compile to the same patch with `patchVersion: 1`. Split at the first equals sign, use dotted field names and parse numbers only for numeric fields. Reject duplicate destinations. Use JSON for arrays and source IDs containing dots or equals signs. Omission preserves existing values.

| Patch field | Write semantics |
| --- | --- |
| `selection.appearance`, `selection.density`, `selection.platform` | Update `axes.selection`. Preserve `foundations.density`, platform target and all exported scopes. |
| `colors.seeds`, `colors.method` | Match `colors.sources[].id` exactly and set `hex`. Set `colors.profile` globally to `oklch` or `hct`. Preserve source order, role bindings and recovery metadata. Recompute sampled tones when their seed or method changes, following Builder. |
| `foundations.spacingBase`, `sizingBase`, `radiusBase`, `strokeBase`, `elevation` | Update scale inputs within the current profile. Retain authored overrides and component references. |
| `typography.sansFont`, `displayFont`, `monoFont`, `baseSize`, `scale`, `lineHeightMode` | Edit each setting independently. Preserve unrelated role calibration. |
| `themes.strictContrast` | Set `off`, `AA` or `AAA`. Optional contrast export variants are independent. |
| `themes.strictContrastTarget` | Choose `auto` (default), `foreground`, `background` or `solid-white`. |
| `bindings[]` | Each entry has `target`, `reference` and exactly one of `colorMode` or `density`. Use a compatible source ID to bind or `null` to reset inheritance. |

Validate shape first, then resolve all IDs against the same input revision. Each binding targets an editable appearance color in Light or Dark, or editable geometry in a density. Show inherited effects across appearances. Reset only the selected channel, retaining separate opacity settings. Reject ambiguous IDs, duplicate target/scope pairs, generated-only targets, incompatible types, forbidden ownership edges and cycles in the resulting graph. Apply scalar edits first, then bindings as one batch. Validate the complete candidate with Builder's preset tracking rules, including derived changes to `systemPresetId` and `platform.starter`.

### Synchronize local Figma files

```sh
alma plan --sync dark.tokens.json --appearance dark --density compact --json
alma apply --sync dark.tokens.json --appearance dark --density compact --if-plan "${PLAN_ID:?}"
```

Set `PLAN_ID` from this sync plan before applying. Use one W3C tree, repeated collection files or a manifest plus its extracted mode files. Resolve manifest entries only against explicitly supplied files. Reject duplicate filenames, ambiguous modes and incompatible profiles. Use Builder's sync review to return `context`, `unchanged` and `skipped[]` with paths and reasons alongside the plan. Missing tokens stay untouched. By default, skipped edits block the batch and appear in diagnostics. Pass `--allow-skipped` to both plan and apply to accept the supported subset. Conflicts, cycles and irreproducible edits always block. Sync and migrations require `--if-plan` on apply.

### Export and build

| `FORMAT` | Artifact | Scope |
| --- | --- | --- |
| `graph` | Editable Alma token graph JSON, including config, aliases and recipes | Complete project |
| `composition` / `document` | Composition Markdown or the preserved document variables JSON. Missing snapshot is an error. | Complete project |
| `css` / `scss` / `typescript` | Stylesheet or typed public token module | All scopes with project defaults |
| `component-recipes` | Schema 2 visual recipes, slot rules and canonical references | Selected recipes and dependencies |
| `dtcg` | DTCG 2025.10 ZIP with sets, resolver, audit, manifest, checksums and applicable recipes | All contexts |
| `resolved` | DTCG JSON with references resolved | One context |
| `figma` / `figma-plugin` | W3C JSON preserving relationships or Design Token Manager compatibility JSON | One context |
| `figma-modes` | Design Token Manager ZIP with collection manifest and mode files | All contexts |

- Consumer formats accept `--prefix NAME` (default from `dsPrefix`) and repeated `--exclude FACET=VALUE`. These options are unavailable for complete-project formats. Use the shared naming validator. Reject unknown filters and public name collisions. Retain dependencies required by aliases and recipes, and report how many were restored.
- `--contrast` adds generated `-contrast` appearances using Builder's contrast export rules. It is available for graph, stylesheets, TypeScript, DTCG and Figma outputs. Single-context targets can select a generated ID when enabled. Reject unsatisfied required pairs. Keep the authored defaults and WCAG policy unchanged.
- `export` and `generate` require a file destination. Create it exclusively unless `--overwrite` is explicit. Protect all inputs and the project, including filesystem aliases. Render and validate before publishing through a temporary sibling. Output files never share stdout with diagnostics.

The [build schema](packages/cli/schemas/build.schema.json) and [seven-target example](packages/cli/examples/build.json) use `buildVersion: 1` and an ordered `targets` array. Each target mirrors `export` with `format`, relative `out` and applicable options. For example, `--exclude layer=component` becomes `"exclude": { "layer": ["component"] }`. Reject unsupported combinations, absolute paths, traversal, symlink escapes and colliding files or directories before rendering.

Build a fresh directory under the destination's parent. Validate all targets and publish the staged tree by renaming it to an absent destination. Never replace an existing directory. Use a new destination for the next release. `--check` regenerates in memory and reports missing, different and unexpected files without writing. Sort generated entries deterministically and use the Builder package timestamp default for reproducible archives. Pin engine versions in CI.

### Standalone generation

```sh
alma generate foundations --out foundations.json
printf '%s\n' '{"sourceColor":"#6750A4","variant":"tonal-spot"}' | alma generate md3 --input - --out material.json
```

`colors`, `foundations` and `typography` take JSON overrides for their public config factories and emit the corresponding generator's native JSON result. For typography, resolve `presetId` before applying overrides. `md3` takes `MaterialOptions` and emits the full Material theme. Reject unknown settings and invalid values. Keep these outputs separate from the editable Alma project. HCT in a project changes palette generation only.

### Validation, automation and recovery

`check` validates source settings, graph integrity, names, references, composition, recipe dependencies, export registry and context resolution. Report contrast counts for `pass`, `fail`, `unchecked` and `exempt` by appearance. `--fail-on contrast` blocks failed and unchecked pairs at the configured level (AA when off). `--fail-on warning` promotes warnings. `--contrast` also validates export variants. `diff --fail-on breaking` blocks removed IDs, removed contexts, disappeared public names and type changes. Match tokens by stable identity, scope primitive comparisons to the profile and report incompatible profiles explicitly.

With `--json` write one [v1 result](packages/cli/schemas/result.schema.json) to stdout on success or failure. Send logs to stderr. Use the command path without arguments in `command`, such as `tokens show`, or `alma` for a parse failure before command selection. Human output may change. Consumers should branch on diagnostic codes and tolerate additive payload fields. On failure `data` is null. Put any available validation counts, skipped paths or differing files in diagnostic details.

```json
{
  "version": 1,
  "command": "plan",
  "ok": false,
  "data": null,
  "diagnostics": [
    {
      "severity": "error",
      "code": "UNKNOWN_SOURCE",
      "path": "/colors/seeds/acccent",
      "message": "No source has ID 'acccent'.",
      "suggestions": ["accent"]
    }
  ]
}
```

| Exit | Meaning | Example codes |
| --- | --- | --- |
| 0 | Success, including unchanged edits | |
| 2 | Usage, malformed edit or invalid options | `INVALID_PATCH`, `UNKNOWN_SOURCE`, `INVALID_TARGET` |
| 3 | Project, graph, export validation or CI policy failure | `MIGRATION_REQUIRED`, `UNSUPPORTED_PRODUCT`, `CONTRAST_FAILED`, `BREAKING_CHANGE`, `BUILD_DRIFT` |
| 4 | Revision, lock or destination conflict | `STALE_PLAN`, `PROJECT_LOCKED`, `OUTPUT_EXISTS` |
| 5 | Filesystem or unexpected failure | `IO_ERROR`, `INTERNAL_ERROR` |

1. Compute `baseRevision` from the exact project bytes. Bind opaque `planId` to that revision, normalized edit, sync input names and content, effective context and policy flags, engine and contract versions. Use deterministic serialization with sorted object keys and preserved array order. Planning has no filesystem side effects.
2. Return `changed` and `changes[]` sorted by escaped JSON Pointer under `/config`. Include `before` and `after`, omitting only the absent side of an addition or deletion. Count distinct IDs added, removed or changed in type, value or reference per appearance in `affectedTokens`. Count each ID once across its density and platform variants.
3. On apply, acquire an exclusive project lock, reread, recompute and compare any required or supplied plan ID. Abort on mismatch. Validate before writing, recheck the input revision before replacement and release the lock on all exit paths. Use a temporary sibling and atomic rename. Return the plan plus the resulting `revision`. A no-op keeps the original bytes and revision. Protect against competing CLI writers. External editors do not participate in this lock.

### Implementation boundaries and release checks

| Owner | Responsibility |
| --- | --- |
| `packages/cli` | Node ESM entry point `alma`, argument parsing, stdin, filesystem, locks, terminal output and process exit codes. Bundle schemas with the executable. |
| Proposed `packages/core/project` | Extract pure preset tracking, import and migration, normalization, edit planning, token inspection, validation, Figma sync and export orchestration from Builder. Accept data and return data. |
| `packages/core/tokens`, `packages/core/exporters` and `generators/*` | Keep their public APIs independent. Use the shared project registry for scoped exports and the existing generators for calculations. |
| `apps/alma-tokens-builder` | Vue, Pinia, browser files, IndexedDB and previews. Call the same project operations as the CLI. |

Implement and verify in dependency order.

1. Extract the shared engine behind Builder parity fixtures. Verify preset initialization, old graph migration, unsupported versions and Products, metadata preservation and graph reimport.
2. Add the executable and read-only commands. Test the packed binary outside the workspace with no browser globals. Compare token identities, traces, diagnostics, schemas, JSON envelopes and exit codes.
3. Enable plan and apply. Exercise reviewed edits, inherited resets, recovery samples, no-ops, stale plans, concurrent writes, failed writes and Figma sync with skipped paths. Verify unchanged input bytes on failure.
4. Compare Builder and CLI artifacts for the example patch across Light, Dark, both AlmaFrost modes, custom appearances, contrast variants, densities and platforms. Verify archive contents, alias closure, CI drift detection and failed multi-target builds. Compare standalone generation with direct API calls.

## Graphify

```sh
pnpm graph:update
pnpm graph:query "How are color roles generated from seed palettes?"
pnpm graph:watch
```

Install the optional Graphify CLI with `uv tool install graphifyy`. The generated graph lives in `graphify-out/`. AST indexing runs locally without an API key.

The editor's DTCG 2025.10 schemas in `apps/alma-tokens-builder/src/theme/schemas/` come from the [official schema set](https://www.designtokens.org/schemas/2025.10/format.json). The compiled validator checks exports in the browser.
