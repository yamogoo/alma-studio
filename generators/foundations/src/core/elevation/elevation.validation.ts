import { validateNaming } from "../naming/naming.js";
import { toFiniteNumber, toPositiveInteger } from "../shared/math.js";
import type { FoundationWarning } from "../shared/types.js";
import { createValidationWarning } from "../validation/validation.helpers.js";
import type { ElevationConfig } from "./elevation.types.js";

export function validateElevationConfig(config: ElevationConfig): FoundationWarning[] {
  const warnings = validateNaming(config.naming);

  if (toPositiveInteger(config.count) === null) {
    warnings.push(createValidationWarning("count-positive", "Count must be a positive integer of at most 100,000."));
  }

  if (
    config.intensity !== "soft" &&
    config.intensity !== "medium" &&
    config.intensity !== "strong"
  ) {
    const intensity = toFiniteNumber(config.intensity);

    if (intensity === null || intensity < 0) {
      warnings.push(createValidationWarning("intensity-non-negative", "Intensity must be 0 or greater."));
    }
  }

  return warnings;
}
