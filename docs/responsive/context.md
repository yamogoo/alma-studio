# Context and responsive sizing

### Contextual inputs

Declare a read-only communication field with `kind: 'environment'`, a registry key such as `env.viewport.width`, a stable consumer part ID in `environment.consumer` and the domain returned by `environmentDomain(environmentRegistry[key])`. Bind the resulting `@fieldId` like any other typed source. Supply `initial` only for a deliberate fallback. Platform and Foundation are fixed by the build. Use `environmentManifest(product)` to inspect provider requirements.

For SSR, pass a request-local `runtime` with phase `server` to `resolveComponent`. Transfer `environmentSnapshot(tree, product.base.revision)` with the framework payload. For JSON embedded in HTML use `serializeEnvironment`. Supply only transferable public preferences. Restore the same product and snapshot on the first client render. Activate measurement after hydration. Unknown backdrops require explicit bindings or review before making contrast claims.

### Responsive sizing

In **UI Kit → Properties**, open **Sizing** in the right inspector. For a composition select the part in its inspector. **Responsive → Extends** assigns a reusable pattern. Choose the measurement source, axis and boundaries, then assign a value. The lower boundary belongs to the interval and the upper boundary belongs to the next one. A blank upper boundary leaves the interval open. The playhead, zoom and simulated dimensions belong to the preview.

Choose `self` to follow the current recipe for that property, including changes of Size and density. Reset removes the local record and reveals the inherited assignment. For example, when a shared pattern sets a compact height, Button can opt into its own height at the same address. Resetting that segment applies the compact height again. A pinned reference keeps following the pattern. Detach copies the effective rules.

For a headless consumer, read the product from the export with its pinned catalog and Foundation. Preserve the matrix when saving the product. Use `resolveComponent` for a composition and `resolveResponsive` for one catalog target.

```ts
import { unpack, responsiveTokens, resolveResponsive, validateComposition } from '@alma-tokens/compiler'

const product = unpack(document.product)
const context = { ...pinnedContext, mediaTokens: responsiveTokens(foundations) }
const errors = validateComposition(product, context).filter(issue => !issue.warning)
if (errors.length) throw new Error(JSON.stringify(errors))

for (const width of [360, 960]) {
  const decision = resolveResponsive(product, context, 'button', { 'env.container.width': width })
  console.log(decision.props, decision.style, decision.winners, decision.unavailable)
}
```

Measure the parent allocation before transforms. Keep per-host measurements separate. Keep a missing measurement unavailable until the host supplies it. Use `responsiveCss` only for the independent declarations it emits. Resolve the remaining rules through the same component session. Legacy products may omit the matrix.
