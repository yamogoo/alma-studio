import type { FoundationWarning } from "./types.js";

export function hasDuplicates(values: readonly number[]): boolean {
  return new Set(values).size !== values.length;
}

export function warnDuplicateValues(values: readonly number[]): FoundationWarning[] {
  return hasDuplicates(values)
    ? [
        {
          code: "duplicate-rounded-values",
          message: "Rounding creates duplicate values.",
          severity: "warning",
        },
      ]
    : [];
}

export function uniqueValues(values: readonly number[]): number[] {
  return [...new Set(values)];
}

export function isAscending(values: readonly number[]): boolean {
  return values.every((value, index) => index === 0 || value >= values[index - 1]);
}
