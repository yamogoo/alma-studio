import { generateExponentialScale, generateLinearScale } from "../shared/scale.js";
import type { FoundationGenerationResult } from "../shared/types.js";
import type { SizingConfig } from "./sizing.types.js";

export function generateSizing(config: SizingConfig): FoundationGenerationResult {
  return config.model === "linear"
    ? generateLinearScale(config)
    : generateExponentialScale(config);
}
