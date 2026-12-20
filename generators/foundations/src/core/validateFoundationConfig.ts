import { generateFoundationMetric } from "./generateFoundationMetric.js";
import type { FoundationMetricConfig, FoundationWarning } from "./shared/types.js";

export function validateFoundationConfig(config: FoundationMetricConfig): FoundationWarning[] {
  return generateFoundationMetric(config).warnings;
}
