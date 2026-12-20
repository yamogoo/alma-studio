import { normalizeRounding } from "./shared/rounding.js";
import type { FoundationMetricConfig } from "./shared/types.js";

export function normalizeFoundationConfig(config: FoundationMetricConfig): FoundationMetricConfig {
  const naming: FoundationMetricConfig["naming"] = {
    prefix: String(config.naming.prefix ?? "").trim(),
    suffix: String(config.naming.suffix ?? "").trim(),
    strategy: config.naming.strategy === "semantic" ? "semantic" : "numeric",
    semanticBase: Number.isFinite(config.naming.semanticBase)
      ? Number(config.naming.semanticBase)
      : undefined,
  };

  return {
    ...config,
    enabled: config.enabled === true,
    naming,
    fields: normalizeFields(config.fields),
  };
}

function normalizeFields(fields: Record<string, unknown>): Record<string, unknown> {
  const next = { ...fields };

  if ("rounding" in next) {
    next.rounding = normalizeRounding(next.rounding);
  }

  if ("includeBase" in next) {
    next.includeBase = next.includeBase !== false;
  }

  return next;
}
