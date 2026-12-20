import { numericValuesToTokens } from "../shared/tokens.js";
import type { FoundationGenerationResult } from "../shared/types.js";
import { hasBlockingWarnings } from "../validation/validation.helpers.js";
import { validateBreakpointConfig } from "./breakpoint.validation.js";
import type { BreakpointConfig } from "./breakpoint.types.js";

export function generateBreakpoint(config: BreakpointConfig): FoundationGenerationResult {
  const warnings = validateBreakpointConfig(config);

  return {
    tokens: hasBlockingWarnings(warnings)
      ? []
      : numericValuesToTokens(config.values, config.naming),
    warnings,
  };
}
