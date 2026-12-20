import type { SpacingConfig } from "./spacing.types.js";

export const defaultSpacingLinearConfig: SpacingConfig = {
  model: "linear",
  naming: { prefix: "space", suffix: "" },
  startAt: 0,
  endAt: 64,
  step: 4,
  rounding: "floor",
};

export const defaultSpacingExponentialConfig: SpacingConfig = {
  model: "exponential",
  naming: { prefix: "space", suffix: "" },
  base: 4,
  multiplier: 1.25,
  count: 16,
  rounding: 4,
  includeBase: true,
};
