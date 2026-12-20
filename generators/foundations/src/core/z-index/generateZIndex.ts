import { toPositiveInteger, toPositiveNumber } from "../shared/math.js";
import { numericValuesToTokens } from "../shared/tokens.js";
import type { FoundationGenerationResult } from "../shared/types.js";
import { hasBlockingWarnings } from "../validation/validation.helpers.js";
import { validateZIndexConfig } from "./zIndex.validation.js";
import type { ZIndexConfig } from "./zIndex.types.js";

export function generateZIndex(config: ZIndexConfig): FoundationGenerationResult {
  const warnings = validateZIndexConfig(config);
  const step = toPositiveNumber(config.step);
  const count = toPositiveInteger(config.count);

  if (hasBlockingWarnings(warnings) || step === null || count === null) {
    return { tokens: [], warnings };
  }

  return {
    tokens: numericValuesToTokens(
      Array.from({ length: count }, (_, index) => index * step),
      config.naming,
      0,
    ),
    warnings,
  };
}
