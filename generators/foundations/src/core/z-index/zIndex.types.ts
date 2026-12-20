import type { NamingConfig } from "../naming/naming.types.js";

export interface ZIndexConfig {
  naming: NamingConfig;
  step: number;
  count: number;
}
