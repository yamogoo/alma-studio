import type { FoundationWarning } from "../shared/types.js";
import { generateSizing } from "./generateSizing.js";
import type { SizingConfig } from "./sizing.types.js";

export function validateSizingConfig(config: SizingConfig): FoundationWarning[] {
  return generateSizing(config).warnings;
}
