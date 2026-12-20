import type { FoundationRounding } from "../shared/types.js";
import type { NamingConfig } from "../naming/naming.types.js";

export type SpacingModel = "linear" | "exponential";

export interface SpacingLinearConfig {
  model: "linear";
  naming: NamingConfig;
  startAt: number;
  endAt: number;
  step: number;
  rounding: FoundationRounding;
}

export interface SpacingExponentialConfig {
  model: "exponential";
  naming: NamingConfig;
  base: number;
  multiplier: number;
  count: number;
  rounding: FoundationRounding;
  includeBase: boolean;
}

export type SpacingConfig = SpacingLinearConfig | SpacingExponentialConfig;
