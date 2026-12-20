import type { NamingConfig } from "../naming/naming.types.js";

export type ElevationIntensity = number | "soft" | "medium" | "strong";

export interface ElevationConfig {
  naming: NamingConfig;
  intensity: ElevationIntensity;
  count: number;
}

export interface ElevationValue {
  x: number;
  y: number;
  blur: number;
  spread: number;
  opacity: number;
  layers?: Array<{
    x: number;
    y: number;
    blur: number;
    spread: number;
    opacity: number;
  }>;
}
