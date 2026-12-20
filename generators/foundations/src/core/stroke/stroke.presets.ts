import type { StrokeConfig } from "./stroke.types.js";

export const defaultStrokeLinearConfig: StrokeConfig = {
  model: "linear",
  naming: { prefix: "stroke", suffix: "" },
  step: 0.5,
  count: 4,
};

export const defaultStrokePowerConfig: StrokeConfig = {
  model: "power",
  naming: { prefix: "stroke", suffix: "" },
  base: 2,
  count: 4,
  rounding: 0.5,
};
