# Local platform profiles

A PlatformContext can carry one versioned data-only manifest. Import the JSON in Platform → Environment, inspect the resolved differences, then apply or cancel. Platform must be enabled. Import requires a compatible selected density. Reset the authored profile or a local property to resume inheritance. Changes to a parent require a new version and an explicit matching parent pin in the same file.

```json
{
  "schemaVersion": 1,
  "id": "station",
  "profiles": [
    {
      "id": "station", "version": 1, "core": 53, "target": "hmi",
      "source": "Workstation defaults",
      "interaction": {"minTargetSize": 60},
      "restrictions": {"density": ["default"], "minTargetSize": 56}
    }
  ]
}
```

| Domain | Resolution within the domain |
| --- | --- |
| Geometry | Existing Core geometry and compatible Foundation defaults → parent profile → child profile → sparse local PlatformContext → recipe bindings → local recipe overrides → permitted instance selection. A replacement base reference takes ownership of all densities. A density patch affects only its own context. |
| Interaction | Existing target devices and minimum → pinned ancestors → selected profile → explicit product settings. Mandatory capabilities must agree. Minimums take the maximum floor. A hit area may exceed the visible control. |
| Theme | Existing appearance inheritance and sparse channel bindings resolve independently of platform. Explicit bindings retain provenance even for equal colors. |
| Recipe | Per slot and property, match registered facets and supported states. More specific matching predicates win. Competing incomparable writes require an explicit intersection. Compound states retain the existing implication and lock rules. |
| Composition | Existing owner and nested instance cascade. Local overrides reset by removal. |
| Responsive | Existing supported presentation rules and fallback act within one built target. Viewport and input observations cannot select a different build. |

Densities are intersected across the profile chain. Empty intersections, unknown fields, cycles, incompatible pins, invalid references, contradictory directions and mandatory constraint failures require repair before export. A second platform requires a separate build. Inspect the selected target, Classic revision and available modes in the package manifest or the scoped read query. No remote loading or executable profile code is supported.
