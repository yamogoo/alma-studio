import type { FoundationWarning } from "../shared/types.js";
import { generateRoundness } from "./generateRoundness.js";
import type { RoundnessConfig } from "./roundness.types.js";

export function validateRoundnessConfig(config: RoundnessConfig): FoundationWarning[] {
  return generateRoundness(config).warnings;
}
