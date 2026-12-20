import { validateNaming } from "../naming/naming.js";
import { toPositiveInteger, toPositiveNumber } from "../shared/math.js";
import type { FoundationWarning } from "../shared/types.js";
import { createValidationWarning } from "../validation/validation.helpers.js";
import type { ZIndexConfig } from "./zIndex.types.js";

export function validateZIndexConfig(config: ZIndexConfig): FoundationWarning[] {
  const warnings = validateNaming(config.naming);

  if (toPositiveNumber(config.step) === null) {
    warnings.push(createValidationWarning("step-positive", "Step must be greater than 0."));
  }

  if (toPositiveInteger(config.count) === null) {
    warnings.push(createValidationWarning("count-positive", "Count must be a positive integer of at most 100,000."));
  }

  return warnings;
}
