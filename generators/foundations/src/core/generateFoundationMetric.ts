import { generateBreakpoint } from "./breakpoint/generateBreakpoint.js";
import { generateContainer } from "./container/generateContainer.js";
import { generateElevation } from "./elevation/generateElevation.js";
import { generateRoundness } from "./roundness/generateRoundness.js";
import { generateSizing } from "./sizing/generateSizing.js";
import { generateSpacing } from "./spacing/generateSpacing.js";
import { generateStroke } from "./stroke/generateStroke.js";
import { generateZIndex } from "./z-index/generateZIndex.js";
import { normalizeFoundationConfig } from "./normalizeFoundationConfig.js";
import type { ContainerConfig } from "./container/container.types.js";
import type { ElevationConfig } from "./elevation/elevation.types.js";
import type { RoundnessConfig } from "./roundness/roundness.types.js";
import type { SizingConfig } from "./sizing/sizing.types.js";
import type { SpacingConfig } from "./spacing/spacing.types.js";
import type { StrokeConfig } from "./stroke/stroke.types.js";
import type { ZIndexConfig } from "./z-index/zIndex.types.js";
import type {
  FoundationGenerationResult,
  FoundationMetricConfig,
  FoundationRounding,
} from "./shared/types.js";

export function generateFoundationMetric(
  rawConfig: FoundationMetricConfig,
): FoundationGenerationResult {
  const config = normalizeFoundationConfig(rawConfig);

  if (!config.enabled) {
    return { tokens: [], warnings: [] };
  }

  switch (config.kind) {
    case "spacing":
      return generateSpacing(toSpacingConfig(config));
    case "sizing":
      return generateSizing(toSizingConfig(config));
    case "roundness":
      return generateRoundness(toRoundnessConfig(config));
    case "stroke":
      return generateStroke(toStrokeConfig(config));
    case "elevation":
      return generateElevation(toElevationConfig(config));
    case "zIndex":
      return generateZIndex(toZIndexConfig(config));
    case "breakpoint":
      return generateBreakpoint({
        naming: config.naming,
        values: toNumberArray(config.fields.values),
      });
    case "container":
      return generateContainer({
        naming: config.naming,
        items: toContainerItems(config.fields.items),
      });
  }
}

function toSpacingConfig(config: FoundationMetricConfig): SpacingConfig {
  return config.model === "linear"
    ? {
        model: "linear",
        naming: config.naming,
        startAt: Number(config.fields.startAt),
        endAt: Number(config.fields.endAt),
        step: Number(config.fields.step),
        rounding: config.fields.rounding as FoundationRounding,
      }
    : {
        model: "exponential",
        naming: config.naming,
        base: Number(config.fields.base),
        multiplier: Number(config.fields.multiplier),
        count: Number(config.fields.count),
        rounding: config.fields.rounding as FoundationRounding,
        includeBase: config.fields.includeBase !== false,
      };
}

function toSizingConfig(config: FoundationMetricConfig): SizingConfig {
  return toSpacingConfig(config) as SizingConfig;
}

function toRoundnessConfig(config: FoundationMetricConfig): RoundnessConfig {
  return config.model === "linear"
    ? {
        model: "linear",
        naming: config.naming,
        step: Number(config.fields.step),
        count: Number(config.fields.count),
      }
    : {
        model: "exponential",
        naming: config.naming,
        base: Number(config.fields.base),
        multiplier: Number(config.fields.multiplier),
        count: Number(config.fields.count),
        rounding: config.fields.rounding as FoundationRounding,
      };
}

function toStrokeConfig(config: FoundationMetricConfig): StrokeConfig {
  return config.model === "power"
    ? {
        model: "power",
        naming: config.naming,
        base: Number(config.fields.base),
        count: Number(config.fields.count),
        rounding: config.fields.rounding as FoundationRounding,
      }
    : {
        model: "linear",
        naming: config.naming,
        step: Number(config.fields.step),
        count: Number(config.fields.count),
      };
}

function toElevationConfig(config: FoundationMetricConfig): ElevationConfig {
  const intensity = config.fields.intensity;

  return {
    naming: config.naming,
    intensity:
      intensity === "soft" || intensity === "medium" || intensity === "strong"
        ? intensity
        : Number(intensity),
    count: Number(config.fields.count),
  };
}

function toZIndexConfig(config: FoundationMetricConfig): ZIndexConfig {
  return {
    naming: config.naming,
    step: Number(config.fields.step),
    count: Number(config.fields.count),
  };
}

function toNumberArray(value: unknown): number[] {
  return Array.isArray(value) ? value.map((item) => Number(item)) : [];
}

function toContainerItems(value: unknown): ContainerConfig["items"] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.map((item) => ({
    value: Number((item as ContainerConfig["items"][number]).value),
    reference: Number((item as ContainerConfig["items"][number]).reference),
  }));
}
