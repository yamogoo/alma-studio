import type { RoundnessConfig } from "./roundness.types.js";

export const defaultRoundnessLinearConfig: RoundnessConfig = {
  model: "linear",
  naming: { prefix: "radius", suffix: "" },
  step: 4,
  count: 6,
};

export const defaultRoundnessExponentialConfig: RoundnessConfig = {
  model: "exponential",
  naming: { prefix: "radius", suffix: "" },
  base: 2,
  multiplier: 1.25,
  count: 16,
  rounding: 4,
};
