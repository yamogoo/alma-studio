import { formatFoundationNumber, toFiniteNumber, toPositiveInteger } from "../shared/math.js";
import { roundToStep } from "../shared/rounding.js";
import { numericValuesToTokens } from "../shared/tokens.js";
import type { FoundationGenerationResult } from "../shared/types.js";
import { hasBlockingWarnings } from "../validation/validation.helpers.js";
import { validateElevationConfig } from "./elevation.validation.js";
import type { ElevationConfig, ElevationValue } from "./elevation.types.js";

export function generateElevation(config: ElevationConfig): FoundationGenerationResult {
  const warnings = validateElevationConfig(config);
  const count = toPositiveInteger(config.count);

  if (hasBlockingWarnings(warnings) || count === null) {
    return { tokens: [], warnings };
  }

  const intensity = resolveElevationIntensity(config.intensity);
  const nameTokens = numericValuesToTokens(
    Array.from({ length: count }, (_, index) => index + 1),
    config.naming,
  );

  return {
    tokens: Array.from({ length: count }, (_, index) => {
      const level = index + 1;
      const y = level * intensity;
      const blur = (level * 3 + level * level * 0.35) * intensity;
      const spread = level === 1 ? 0 : -0.5 * Math.min(level - 1, 4) * intensity;
      const opacity = roundToStep(Math.min(0.1 + level * 0.012, 0.32), 0.001);
      const value: ElevationValue = {
        x: 0,
        y: roundToStep(y, 0.5),
        blur: roundToStep(blur, 0.5),
        spread: roundToStep(spread, 0.5),
        opacity,
      };

      if (level >= 3) {
        value.layers = [
          {
            x: 0,
            y: roundToStep(level * intensity * 0.45, 0.5),
            blur: roundToStep(level * intensity * 1.8, 0.5),
            spread: 0,
            opacity: roundToStep(value.opacity * 0.7, 0.001),
          },
          { ...value },
        ];
      }

      return {
        name: nameTokens[index]?.name ?? String(level),
        value,
        meta: {
          cssHint: `${formatFoundationNumber(value.x)}px ${formatFoundationNumber(value.y)}px ${formatFoundationNumber(value.blur)}px ${formatFoundationNumber(value.spread)}px`,
        },
      };
    }),
    warnings,
  };
}

function resolveElevationIntensity(intensity: ElevationConfig["intensity"]): number {
  if (intensity === "strong") {
    return 1.55;
  }

  if (intensity === "medium") {
    return 1.2;
  }

  if (intensity === "soft") {
    return 0.85;
  }

  return Math.max(toFiniteNumber(intensity) ?? 1, 0);
}
