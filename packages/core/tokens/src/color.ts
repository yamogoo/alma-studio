export function normalizeColorTokenValue(value: string): string {
  const normalizedValue = value.trim();

  if (normalizedValue.startsWith("#")) {
    return normalizedValue.toLowerCase();
  }

  const match = normalizedValue.match(
    /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+)\s*)?\)$/i,
  );
  if (!match) {
    return normalizedValue;
  }

  const [, r, g, b, a] = match;
  const alpha = a === undefined ? 1 : clamp01(Number(a));

  return `#${toHexPair(Number(r))}${toHexPair(Number(g))}${toHexPair(
    Number(b),
  )}${alpha < 1 ? toHexPair(Math.round(alpha * 255)) : ""}`.toLowerCase();
}

function toHexPair(value: number): string {
  return clampChannel(value).toString(16).padStart(2, "0");
}

function clampChannel(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, Number.isFinite(value) ? value : 1));
}
