export function normalizeTokenPath(path: readonly unknown[]): string[] {
  return path
    .map((segment) => String(segment).trim())
    .filter(Boolean);
}

export function splitTokenPath(value: string, separator = "/"): string[] {
  return normalizeTokenPath(value.split(separator));
}
