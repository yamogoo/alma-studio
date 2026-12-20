import { generateLinearScale, generatePowerScale } from "../shared/scale.js";
import type { FoundationGenerationResult } from "../shared/types.js";
import type { StrokeConfig } from "./stroke.types.js";

export function generateStroke(config: StrokeConfig): FoundationGenerationResult {
  return config.model === "linear"
    ? generateLinearScale(config)
    : generatePowerScale(config);
}
