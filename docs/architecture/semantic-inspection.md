# Inspecting token identities

Start with a prepared package for one authorized project, Core revision and target. The caller owns consent and must select a product closure before preparing a product package. Opening a query never extends that scope.

| Field | Meaning |
| --- | --- |
| id | The existing registry lookup key, also the technical path for many generated tokens |
| canonicalId | A stable comparison key within the project. Named channels use their existing channel ID and any projection coordinate. Other registry entries retain their existing contract ID. |
| owner | The role or source owner. Several projections can have the same owner. |
| path | Public name in this package, including its namespace and any DTCG root marker |
| css | Emitted variable name. This is a lossy spelling and cannot establish identity. |
| layer | The source responsibility in the token contract |

Labels, group order, colors and pixel values do not determine identity. A public key can be resolved with the path option on tokenQuery. Store both the scoped identity and the project pin if retaining a lookup across builds. A path-only external string cannot prove its original intent across unrelated documents. An unrecognized or retired public key needs an explicit migration. An existing alias remains a separate decision even when it resolves to the same value.

## Read the selected graph

~~~ts
const inspect = tokenQuery(model, { appearance: 'light', density: 'default' })
const source = inspect({ path: 'alma.color.extension.rail.thumb.background' })
const page = inspect({
  filter: {
    kind: 'relations', component: 'Button', part: 'root', property: 'minWidth',
    view: 'resolved', selection: { size: 'md' }, limit: 25, offset: 0
  }
})
~~~

Pass exactly one of id, path, canonicalId or filter. The original empty request returns the type catalog and scoped IDs. The tokens filter supports layer, family, owner, semantic type, lifecycle, immediate source and optional provenance. The relations filter uses the existing recipe cascade for an effective selection. Specify a component with selection or active flags. Omit the resolved view to inspect declarations and masked rules. The platform filter reports the pinned build. Pages use stable ID order and contain at most 100 records. Follow dependencies toward inputs and dependents toward consumers. Graph edges cover authored contexts. A selected value uses one resolver context. A host may restrict these reads further.

## Migration and comparison

Technical channel changes retain the channel ID and retire old keys in the editable document. Removal requires resolving dependent references first. An unrelated channel cannot claim a retired key. Restore the original document or choose a new key. The optional channelLifecycle entry is keyed by channel ID. It supports introduced and deprecated Core numbers, a compatible replacement channel ID and rationale. Replacement is advisory. Missing targets, incompatible channel types and loops fail validation.

Use extendedDocument for lossless identity, lifecycle and relative expression metadata. Run buildDiff on two extended documents in the same scope. The artifact diff retains its public path semantics. The semantic summary compares identities and separates recipe changes, reference changes and indirect effects. A different Core, profile or context requires separate review. Unmapped documents cannot establish identity equivalence.

Use platformAlignment on two prepared single-target builds of the same Core, or import a candidate profile and choose **Compare builds** in Platform. The JSON report counts one entry per canonical DTCG identity across the two selected packages. Relations are reported separately. Unsupported states and profile-local primitive availability use the target capabilities and Foundation profile. A missing shared input calls for review. The report never applies the proposed profile.
