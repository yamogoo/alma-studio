import { hasDuplicates, isAscending } from "../shared/arrays.js";
import type { FoundationWarning } from "../shared/types.js";

export function createValidationWarning(
  code: string,
  message: string,
  severity: FoundationWarning["severity"] = "error",
): FoundationWarning {
  return { code, message, severity };
}

export function validateNumericList(
  values: readonly number[],
  label: string,
): FoundationWarning[] {
  return values.some((value) => !Number.isFinite(value))
    ? [createValidationWarning(`${label.toLowerCase()}-values-numeric`, `${label} values must be numeric.`)]
    : [];
}

export function validateAscendingList(
  values: readonly number[],
  label: string,
): FoundationWarning[] {
  return isAscending(values)
    ? []
    : [createValidationWarning(`${label.toLowerCase()}-values-ascending`, `${label} values must be sorted ascending.`)];
}

export function validateUniqueList(
  values: readonly number[],
  label: string,
): FoundationWarning[] {
  return hasDuplicates(values)
    ? [createValidationWarning(`${label.toLowerCase()}-values-unique`, `${label} values must not contain duplicates.`)]
    : [];
}

export function hasBlockingWarnings(warnings: readonly FoundationWarning[]): boolean {
  return warnings.some((warning) => warning.severity === "error");
}
