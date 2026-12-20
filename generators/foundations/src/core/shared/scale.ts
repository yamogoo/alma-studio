import { validateNaming } from "../naming/naming.js";
import type { NamingConfig } from "../naming/naming.types.js";
import { uniqueValues, warnDuplicateValues } from "./arrays.js";
import { MAX_GENERATED_TOKENS, formatFoundationNumber, toFiniteNumber, toPositiveInteger, toPositiveNumber } from "./math.js";
import { normalizeRounding, roundFoundationValue } from "./rounding.js";
import { numericValuesToTokens } from "./tokens.js";
import type { FoundationGenerationResult, FoundationRounding, FoundationWarning } from "./types.js";
import { createValidationWarning, hasBlockingWarnings } from "../validation/validation.helpers.js";

export interface LinearScaleConfig {
  naming: NamingConfig;
  startAt?: number;
  endAt?: number;
  step: number;
  count?: number;
  rounding?: FoundationRounding;
  includeZero?: boolean;
}

export interface ExponentialScaleConfig {
  naming: NamingConfig;
  base: number;
  multiplier: number;
  count: number;
  rounding?: FoundationRounding;
  includeBase: boolean;
}

export interface PowerScaleConfig {
  naming: NamingConfig;
  base: number;
  count: number;
  rounding?: FoundationRounding;
}

export function generateLinearScale(config: LinearScaleConfig): FoundationGenerationResult {
  const warnings: FoundationWarning[] = [...validateNaming(config.naming)];
  const step = toPositiveNumber(config.step);

  if (step === null) {
    warnings.push(createValidationWarning("step-positive", "Step must be greater than 0."));
  }

  if (config.count !== undefined) {
    const count = toPositiveInteger(config.count);
    if (count === null) {
      warnings.push(createValidationWarning("count-positive", "Count must be a positive integer of at most 100,000."));
    }

    if (hasBlockingWarnings(warnings) || step === null || count === null) {
      return { tokens: [], warnings };
    }

    const offset = config.includeZero === true ? 0 : 1;
    const values = Array.from({ length: count }, (_, index) =>
      roundFoundationValue((index + offset) * step, config.rounding),
    );
    const tokenValues = uniqueValues(values);

    return {
      tokens: numericValuesToTokens(tokenValues, config.naming),
      warnings: [...warnings, ...warnDuplicateValues(values)],
    };
  }

  const startAt = toFiniteNumber(config.startAt);
  const endAt = toFiniteNumber(config.endAt);

  if (startAt === null) {
    warnings.push(createValidationWarning("start-at-numeric", "Start at must be numeric."));
  }

  if (endAt === null) {
    warnings.push(createValidationWarning("end-at-numeric", "End at must be numeric."));
  }

  if (hasBlockingWarnings(warnings) || step === null || startAt === null || endAt === null) {
    return { tokens: [], warnings };
  }

  if (startAt < 0 || endAt < 0) {
    warnings.push(createValidationWarning("values-non-negative", "Values must be non-negative."));
    return { tokens: [], warnings };
  }

  const values: number[] = [];
  if (endAt >= startAt && (endAt - startAt) / step >= MAX_GENERATED_TOKENS) {
    warnings.push(createValidationWarning("scale-limit", "Scale would generate more than 100,000 tokens."));
    return { tokens: [], warnings };
  }

  for (let value = startAt; value <= endAt + Number.EPSILON; value += step) {
    values.push(roundFoundationValue(value, config.rounding));
    if (value >= endAt) break;
    if (value + step <= value || values.length >= MAX_GENERATED_TOKENS) {
      warnings.push(createValidationWarning("scale-limit", "Scale cannot advance within the supported precision and token limit."));
      return { tokens: [], warnings };
    }
  }

  const lastValue = values[values.length - 1] ?? startAt;
  if (lastValue !== endAt) {
    warnings.push({
      code: "linear-end-not-reached",
      message: `Ends at: ${formatFoundationNumber(lastValue)} (not reaching ${formatFoundationNumber(endAt)})`,
      severity: "warning",
    });
  }

  return {
    tokens: numericValuesToTokens(uniqueValues(values), config.naming),
    warnings: [...warnings, ...warnDuplicateValues(values)],
  };
}

export function generateExponentialScale(
  config: ExponentialScaleConfig,
): FoundationGenerationResult {
  const warnings = validateExponentialScale(config);

  if (hasBlockingWarnings(warnings)) {
    return { tokens: [], warnings };
  }

  const base = Number(config.base);
  const multiplier = Number(config.multiplier);
  const count = Math.round(Number(config.count));
  const offset = config.includeBase ? 0 : 1;
  const rounding = normalizeRounding(config.rounding);
  const values = Array.from({ length: count }, (_, index) =>
    roundFoundationValue(base * Math.pow(multiplier, index + offset), rounding),
  );
  const tokenValues = uniqueValues(values);

  return {
    tokens: numericValuesToTokens(tokenValues, config.naming),
    warnings: [...warnings, ...warnDuplicateValues(values)],
  };
}

export function generatePowerScale(config: PowerScaleConfig): FoundationGenerationResult {
  const warnings: FoundationWarning[] = [...validateNaming(config.naming)];
  const base = toPositiveNumber(config.base);
  const count = toPositiveInteger(config.count);

  if (base === null) {
    warnings.push(createValidationWarning("base-positive", "Base must be greater than 0."));
  }

  if (count === null) {
    warnings.push(createValidationWarning("count-positive", "Count must be a positive integer of at most 100,000."));
  }

  if (hasBlockingWarnings(warnings) || base === null || count === null) {
    return { tokens: [], warnings };
  }

  const rounding = normalizeRounding(config.rounding);
  const values = Array.from({ length: count }, (_, index) =>
    roundFoundationValue(Math.pow(base, index), rounding),
  );
  const tokenValues = uniqueValues(values);

  return {
    tokens: numericValuesToTokens(tokenValues, config.naming),
    warnings: [...warnings, ...warnDuplicateValues(values)],
  };
}

function validateExponentialScale(config: ExponentialScaleConfig): FoundationWarning[] {
  const warnings: FoundationWarning[] = [...validateNaming(config.naming)];

  if (toPositiveNumber(config.base) === null) {
    warnings.push(createValidationWarning("base-positive", "Base must be greater than 0."));
  }

  if (toPositiveNumber(config.multiplier) === null) {
    warnings.push(createValidationWarning("multiplier-positive", "Multiplier must be greater than 0."));
  }

  if (toPositiveInteger(config.count) === null) {
    warnings.push(createValidationWarning("count-positive", "Count must be a positive integer of at most 100,000."));
  }

  return warnings;
}
