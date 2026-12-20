import { generateExponentialScale, generateLinearScale } from "../shared/scale.js";
import type { FoundationGenerationResult } from "../shared/types.js";
import type { RoundnessConfig } from "./roundness.types.js";

export function generateRoundness(config: RoundnessConfig): FoundationGenerationResult {
  return config.model === "linear"
    ? generateLinearScale({ ...config, includeZero: true })
    : generateExponentialScale({ ...config, includeBase: true });
}
