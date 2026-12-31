# Relative recipe geometry

In Geometry → Recipes select an editable geometry property. Choose a direct token or a geometry operation. Supply an absolute token path and the second dimension or unitless ratio. The declaration shows its source, expression, density, appearance and px result. Apply creates a sparse rule. Reset removes the local declaration. Use Rendered geometry in the component preview to inspect the measured box and computed padding, gap and radius.

The existing StyleValue operation tree is the serialization format. A typical radius rule for the md size uses this value.

```json
{"op":"multiply","args":[{"token":"component/default/archetypes/control/size/md/height"},0.5]}
```

- A token leaf resolves through the current geometry and Foundation context or a registered absolute font-size or line-height property. The Studio align shortcut computes half the difference between two lengths. For fixed or minimum-height rows use the declared height and a known absolute line height. Wrapped content continues to use intrinsic layout. No layout measurement can feed a declaration.
- Add, subtract, min and max take two lengths. Multiply and divide take one length and a finite ratio. Division by zero, negative final lengths other than signed outline offset, unsupported properties, percentage radius, unitless line height, runtime inputs, cycles and unbounded expressions are rejected. Ratios scale a declared dimension. A half-height radius stays absolute even when the box stretches.
- Keep a visible box and its minimum interaction target separate. Platform geometry floors apply after resolution. A specific matching override can replace a broad calculation in one state.
- Standard token values and aliases remain unchanged. The component recipe sidecar and Alma extension retain the operation and dependency IDs. Source closure follows each operand. The existing Web compiler emits CSS calculations, and ProductDS pilot rules carry resolved values for supported densities of their pinned build. Changes to sources require revalidation and rebuilding that target.
- Measurements are browser-only diagnostics. The box is measured in viewport CSS pixels, including preview zoom. Computed styles are reported separately. No additional tokens, state matrix or runtime layout solver are generated.
