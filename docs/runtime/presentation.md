# Surfaces, shape and motion

### Surface materials

Store reusable custom materials in `assetFiles.materials` and assign their stable IDs through the existing `themes.surfaceMaterials.materialRecipes` bindings. Use `projectMaterials(config)` when passing a project to the Vue theme provider. A material can extend another preset and supply sparse light and dark patches. Moving or renaming its file preserves references.

To combine materials, choose **Create or copy → compose**. A preset such as `{ layers: ['floatingChrome', 'frostedGlass'] }` keeps one assignment ID. Layers paint from bottom to top. Only Frosted Glass can sample the painted layers below. Edit each source preset for appearance-specific values. Nested composites and unresolved layer IDs are rejected. Meta Effects also accept additional layers, combined as shadows and filter operations.

For Mesh Gradient, enable `modules.paperShaders` and use `module://paperShaders/meshGradient` or extend it in Assets. The WebGL2 adapter loads on demand and uses the nearest theme's CSS variables for bound inputs. Reduced motion keeps a static frame. Forced colors and reduced transparency use a standard surface. Disabling the module preserves authored references for recovery. Restore the module or replace those references before delivery.

### Shape contours

Use `Shape` for a noninteractive visual layer. Pass a definition or a stable reference such as `shape.technical.chevron`. The host owns focus, sizing and interaction. The paint layer delegates intent, treatment and materials to Surface. Use `clipContent` for decorative content and leave interactive descendants unclipped. The default layout keeps the host rectangular.

The optional modules `basicShapes`, `technicalShapes`, `expressiveShapes` and `pixelShapes` enable system presets in the asset library. Store project contours under `assetFiles.shapes` with IDs starting with `shape.custom.`. Bind a role through `themes.default.geometry.shapes`. A radius accepts a number or a registered Foundation reference such as `sizing.radius.2`. Fixed dimensions use pixels and proportional dimensions use percentages of the shorter side.

The vector importer accepts a single closed path or polygon in an SVG with a viewBox. It flattens curves to normalized points. It rejects open paths, intersections, scripts, external references and illustration layers. Shape data travels in the component recipe extension and the web shape manifest.

### Procedural material pack

Enable `modules.proceduralMaterials` and choose a system preset in Assets → Materials. Extend a preset for local edits. The same procedure controls the preview and the delivered material. Bind colors and scalar parameters through the material bindings. Static mode renders on changes, animated mode uses the shared scheduler, interactive mode follows the pointer. Reduced motion freezes playback. Reduced transparency keeps the underlying surface.

Call `provideLightingScope('isolate')` in a Vue parent. In a descendant call `useLightEmitter(elementRef, () => ({color:'resolvedSurface.background', intensity:1, radius:160, falloff:2}))`. Use `merge` to admit parent lights. Reactive Glass uses the nearest sources within the selected quality budget. Its edge lighting approximates rounded bounds inside the actual clip. Low quality uses CSS. Neither path simulates physical ray tracing. Sample contrast checks the procedural layer against light and dark backdrops. Verify actual text on the final composite.

### Squircle geometry

Use `makeShape('squircle','App icon',{topLeftRadius:'sizing.radius.2',cornerSmoothing:.6,preserveSmoothing:'on'})` for a Shape asset. Set the other three radii independently. Radius controls corner extent. Smoothing controls curvature continuity from 0 to 100% and accepts a normalized numeric binding such as `opacity.alpha.48`. Compare 30%, 60% and 100% against Round in Assets → Shapes. Try Avatar, Card, Button or Image Container with the same outline, Frost or Liquid Glass material.

The adapter caches 512 paths at logical dimensions. The stroke is twice the requested width clipped at the contour, so the entire visible stroke is inside. The content uses the same path by default. Place outer effects on the wrapper. SSR uses ordinary rounded corners until measurement. SVG clipping handles browsers without CSS path support. No exact platform match is implied.

Bundled figma-squircle 1.1.0 notice

MIT License

Copyright (c) 2021 Tien Pham

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

### Experimental corner geometry

Enable Corner Geometry in Config. Set curvature in the range −4 to 4, or choose Notch or Square. The optional normalization compensates diagonal depth for moderate convex curves. The semantics and stored radius stay intact. Use Geometry in the recipe inspector for a local override. Reset returns to the inherited setting.

The Foundation setting and theme geometry accept `cornerGeometry: { enabled: true, curvature: 2, normalizeRadius: true }`. ProductDS can supply a sparse configuration patch. Explicit Shape contours retain their SVG path. Native enhancement requires support for the selected superellipse. Unsupported engines retain the original radius. Inspect corners.json and corners.css in enabled web recipe exports. Experimental, disabled by default and outside the frozen semantic vocabulary.

### Motion patterns

In a component’s Motion tab, choose Timeline, pick a trigger and assign a pattern to an anatomy row. Use Pattern library to derive a reusable pattern, adjust the shared or independent stops and save it. A group shares progress and easing. Extract a property to give it independent timing. Grouping requires matching stops and segment timings. Preview time is transient.

Use the compiler's `editor/workbench/motion/patterns` exports to resolve or compile a pattern and inspect the resulting timeline. Parameter values use token paths or references such as `$amount`, `previous` and `next`. The ProductDS motion library owns derived patterns. Component timelines reference them by ID. The agent document includes assignments and serializable easing definitions. The legacy Rules view retains button feedback compatibility.

Bundled motion-utils notice

The MIT License (MIT)

Copyright (c) 2024 [Motion](https://motion.dev) B.V.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

### Tree navigation

Use one named `Tree` around a `TreeContainer` and `TreeStack`. Give each `TreeItem` a unique, stable `value` and an accessible `label`. Put nested items in the parent's `#children` slot. Omit the slot for leaves. Use `#leading` and `#expandedLeading` for decorative icons and `#trailing` for a count. The folder control toggles expansion. Clicking the title selects the row.

```vue
<Tree label="Library" inline-density="default" default-selected-value="colors">
  <TreeContainer><TreeStack>
    <TreeItem value="assets" label="Assets" default-expanded>
      <template #children>
        <TreeItem value="colors" label="Colors">
          <template #trailing><Tag :count="0" /></template>
        </TreeItem>
      </template>
    </TreeItem>
  </TreeStack></TreeContainer>
</Tree>
```

Use `v-model:selected-value` on Tree or `v-model:expanded` on individual branches for controlled state. Listen for `activate` on Tree to handle leaf activation. Arrow keys move focus through visible rows. Horizontal arrows follow reading direction. Space selects and Enter opens a branch or activates a leaf. Collapsing a branch retains the selection.

Set `inlineDensity` per tree. The compact step uses `spacing/8`, default combines `spacing/7` with `spacing/6`, and comfortable uses `spacing/9`. The available width limits indentation. Set `:guides="false"` to hide the branch guides. Item paint applies to each visual row independently of its child group.

### Local navigation

Use a Router with a scoped definition and place RouteTrigger around a single control. Bind its click, submit or model update to an action. A controlled model reads the active route from that provider. The nearest router handles local actions. Parent and named ancestor scopes are explicit. A URL adapter can dispatch the same actions. No browser history is required.

PageTransition with routerScope="local" exposes the active route through routeOutlet. Route IDs identify navigation entries, view IDs address parts or declared slots. Page and Sheet registrations retain their screen identity. The ordered route list drives next and previous. Back and forward follow successful history entries. Route-specific settings take precedence over replace, spatial direction and the default strategy, in that order. The dominant absolute displacement wins, with ties resolved in X, Y, depth order. Logical positions remain independent of editor zoom and placement.

In Studio use Page Transition → Composition to add views and inspect positions, Motion → Timeline to select incoming and outgoing patterns, and Preview to exercise bindings. The map can be restyled independently of serialized coordinates. A new navigation settles previous outlet animations. Reduced motion switches immediately. The original direction-based adapter remains available without a router scope.

### SpatialLayer

Spatial Foundation v1 is opt-in. Use spatialTokens(profile, product, used) to project the necessary paths without changing the active platform profile. SpatialLayer accepts a spatial object and optional tokens. Numeric length values are pixels, rotations degrees and scale factors unitless. The resolver composes translate3d, X/Y/Z rotation and scale3d in order. Identity adds no transform. Named tokens and aliases can be inherited through motionLibrary.spatial. Spatial depth is independent of stacking order and elevation.

A parent perspective projects children. Use preserve-3d across intermediate layers and put filtered or masked treatments inside the transformed wrapper. Opacity, clipping, filters and isolation may flatten descendants. A portal starts a different projection context. Keep focus, inert content and dismissal with the Sheet or Dialog. Use the Studio Spatial inspector to test linked scale, flat editing, nested projection, sheet gestures and reduced motion. Flat is a transient preview. The compositor uses the existing pattern timeline with one clock per target group.

### Vector animation and icon assets

The Lucide catalog uses the pinned Vue module. Enable lucide and optionally lucideAnimated to assign assets in the Icon picker. The two verified motion mappings are Heart and ArrowRight. The SVG adapter preserves the upstream paths and uses transform-based pulses instead of a React runtime. Other entries are available as static icons. Use module://lucide/heart with a registered Vue library or module://lucideAnimated/heart for its animated counterpart. Source changes keep the Icon's semantic color and dimensions.

Import licensed vector animations under Assets → Animations. The registry retains the original data behind assets://animation-… IDs. The safe subset supports precompositions, solid, null and shape layers, named markers and packaged themes. Expressions, external resources, fonts, embedded images, state machines, unsupported layers and archives exceeding the size or entry budget are rejected. The playback library license does not grant rights to imported artwork.

Provide a local asset lookup via the alma:animation injection key. Lottie exposes play, pause, stop, restart and normalized seek. A motion-controlled player suspends its own clock. The selected frame range uses the animation's local frame coordinates regardless of playback direction. Exposed color slots accept CSS custom property references. Fixed colors are preserved. The Vue adapter lazily loads the local WebAssembly module and disposes each player independently. A Content Security Policy that disallows WebAssembly must remain intact.
