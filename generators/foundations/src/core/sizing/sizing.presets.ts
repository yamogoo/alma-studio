import type { SizingConfig } from "./sizing.types.js";

export const defaultSizingLinearConfig: SizingConfig = {
  model: "linear",
  naming: { prefix: "size", suffix: "" },
  startAt: 0,
  endAt: 128,
  step: 4,
  rounding: "floor",
};

export const defaultSizingExponentialConfig: SizingConfig = {
  model: "exponential",
  naming: { prefix: "size", suffix: "" },
  base: 2,
  multiplier: 1.5,
  count: 20,
  rounding: 2,
  includeBase: true,
};
