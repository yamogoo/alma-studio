import type { FoundationWarning } from "../shared/types.js";
import { generateSpacing } from "./generateSpacing.js";
import type { SpacingConfig } from "./spacing.types.js";

export function validateSpacingConfig(config: SpacingConfig): FoundationWarning[] {
  return generateSpacing(config).warnings;
}
