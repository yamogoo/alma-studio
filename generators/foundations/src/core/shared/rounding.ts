import type { FoundationRounding } from "./types.js";

export function normalizeRounding(value: unknown): FoundationRounding {
  if (value === "floor" || value === "ceil" || value === "none") {
    return value;
  }

  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric > 0 ? numeric : "none";
}

export function roundFoundationValue(
  value: number,
  rounding: FoundationRounding = "none",
): number {
  if (rounding === "floor") {
    return Math.floor(value);
  }

  if (rounding === "ceil") {
    return Math.ceil(value);
  }

  if (rounding === "none") {
    return Number(value.toFixed(3));
  }

  return roundToStep(value, rounding);
}

export function roundToStep(value: number, step: number): number {
  return Number((Math.round(value / step) * step).toFixed(3));
}
