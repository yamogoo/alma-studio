import { defaultContainerItems } from "./container/container.presets.js";
import { defaultElevationConfig } from "./elevation/elevation.presets.js";
import { defaultRoundnessLinearConfig } from "./roundness/roundness.presets.js";
import { defaultSizingLinearConfig } from "./sizing/sizing.presets.js";
import { defaultSpacingLinearConfig } from "./spacing/spacing.presets.js";
import { defaultStrokeLinearConfig } from "./stroke/stroke.presets.js";
import { defaultZIndexConfig } from "./z-index/zIndex.presets.js";
import { getBreakpointPresetValues } from "./breakpoint/breakpoint.presets.js";
import type { FoundationMetricConfig } from "./shared/types.js";

export function createFoundationConfig(): FoundationMetricConfig[] {
  return [
    {
      kind: "spacing",
      enabled: true,
      model: defaultSpacingLinearConfig.model,
      naming: defaultSpacingLinearConfig.naming,
      fields: { ...defaultSpacingLinearConfig },
    },
    {
      kind: "sizing",
      enabled: true,
      model: defaultSizingLinearConfig.model,
      naming: defaultSizingLinearConfig.naming,
      fields: { ...defaultSizingLinearConfig },
    },
    {
      kind: "roundness",
      enabled: true,
      model: defaultRoundnessLinearConfig.model,
      naming: defaultRoundnessLinearConfig.naming,
      fields: { ...defaultRoundnessLinearConfig },
    },
    {
      kind: "stroke",
      enabled: true,
      model: defaultStrokeLinearConfig.model,
      naming: defaultStrokeLinearConfig.naming,
      fields: { ...defaultStrokeLinearConfig },
    },
    {
      kind: "elevation",
      enabled: true,
      model: "preset",
      naming: defaultElevationConfig.naming,
      fields: { ...defaultElevationConfig },
    },
    {
      kind: "zIndex",
      enabled: true,
      model: "levels",
      naming: defaultZIndexConfig.naming,
      fields: { ...defaultZIndexConfig },
    },
    {
      kind: "breakpoint",
      enabled: true,
      model: "preset",
      naming: { prefix: "bp", suffix: "" },
      fields: { values: getBreakpointPresetValues("desktop-web") },
    },
    {
      kind: "container",
      enabled: true,
      model: "preset",
      naming: { prefix: "container", suffix: "" },
      fields: { items: defaultContainerItems },
    },
  ];
}
