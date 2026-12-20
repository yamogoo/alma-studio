import type { FoundationRounding } from "../shared/types.js";
import type { NamingConfig } from "../naming/naming.types.js";

export interface RoundnessLinearConfig {
  model: "linear";
  naming: NamingConfig;
  step: number;
  count: number;
}

export interface RoundnessExponentialConfig {
  model: "exponential";
  naming: NamingConfig;
  base: number;
  multiplier: number;
  count: number;
  rounding: FoundationRounding;
}

export type RoundnessConfig = RoundnessLinearConfig | RoundnessExponentialConfig;
