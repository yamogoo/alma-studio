import type { NamingConfig } from "../naming/naming.types.js";

export type BreakpointPresetId =
  | "desktop-web"
  | "web"
  | "mobile"
  | "tv"
  | "hmi-automotive"
  | "watch"
  | "desktop-app";

export interface BreakpointPreset {
  id: BreakpointPresetId;
  label: string;
  values: number[];
}

export interface BreakpointConfig {
  naming: NamingConfig;
  values: number[];
}
