import type { FoundationRounding } from "../shared/types.js";
import type { NamingConfig } from "../naming/naming.types.js";

export interface StrokeLinearConfig {
  model: "linear";
  naming: NamingConfig;
  step: number;
  count: number;
}

export interface StrokePowerConfig {
  model: "power";
  naming: NamingConfig;
  base: number;
  count: number;
  rounding: FoundationRounding;
}

export type StrokeConfig = StrokeLinearConfig | StrokePowerConfig;
