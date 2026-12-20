import { generateExponentialScale, generateLinearScale } from "../shared/scale.js";
import type { FoundationGenerationResult } from "../shared/types.js";
import type { SpacingConfig } from "./spacing.types.js";

export function generateSpacing(config: SpacingConfig): FoundationGenerationResult {
  return config.model === "linear"
    ? generateLinearScale(config)
    : generateExponentialScale(config);
}
