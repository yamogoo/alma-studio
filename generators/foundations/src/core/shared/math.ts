export function formatFoundationNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(3)));
}

export function toFiniteNumber(value: unknown): number | null {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

export function toPositiveNumber(value: unknown): number | null {
  const numeric = toFiniteNumber(value);
  return numeric !== null && numeric > 0 ? numeric : null;
}

// Bound the work performed by generators accepting caller-owned scale counts.
export const MAX_GENERATED_TOKENS = 100_000;

export function toPositiveInteger(value: unknown): number | null {
  const numeric = toFiniteNumber(value);
  const count = numeric === null ? 0 : Math.round(numeric);
  return count > 0 && count <= MAX_GENERATED_TOKENS ? count : null;
}
