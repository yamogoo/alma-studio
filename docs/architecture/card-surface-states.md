# CardSurface states

Core 49 uses the same state matrix for every CardSurface intent as ControlSurface. The preset includes default, hover, pressed, focused, selected and disabled. Added intents share the same axis. Each state supports solid, outline and transparent treatments. The selected material stays independent.

## Moving a project

Open the CardSurface appearance editor and expand **Semantic contracts**. A Core 47 project first needs the existing reviewed migration to 48. From 48, choose **Review migration to Core 49**. Check the result, then cancel or apply the reviewed changes. Save and reopen the draft before exporting. A pinned ProductDS continues to use its selected Core until explicitly updated.

For a new project, call `initialize({revision:49})`. For an existing 48 project, `previewCardStateMigration(config)` returns a candidate and a conflict list. Keep the original configuration until review succeeds. Do not change a saved version number by hand.

## Consuming the matrix

Select an intent, treatment and state to inspect resolved values and code. For example, `theme.default.archetypes.cardSurface.intent.panel.treatment.solid.state.hover.foreground` is independent of the default foreground. Prefer the exported bindings to per-component colors.

InteractiveCard consumes the current state, including native keyboard focus and controlled selection. A static Card uses default. The Vue adapter for Core 49 uses `cardSurface.revision` 49 and keeps `controlSurface.revision` 47. The older sparse adapter uses 47 for both owners on Core 47 and 48. On those revisions only Item provides the complete CardSurface matrix.
