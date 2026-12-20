import type { NamingConfig } from "../naming/naming.types.js";

export interface ContainerItem {
  value: number;
  reference: number;
}

export interface ContainerConfig {
  naming: NamingConfig;
  items: ContainerItem[];
}
