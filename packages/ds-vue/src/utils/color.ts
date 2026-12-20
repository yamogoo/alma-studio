export type ColorState = {
  r: number;
  g: number;
  b: number;
  a: number;
};

export type Rgb = {
  r: number;
  g: number;
  b: number;
};

export type Hsv = {
  h: number;
  s: number;
  v: number;
};

export type Hls = {
  h: number;
  l: number;
  s: number;
};

export type Point = {
  x: number;
  y: number;
};

export type WheelGeometry = {
  center: Point;
  outerRadius: number;
  innerRadius: number;
  triangleRadius: number;
  whiteVertex: Point;
  blackVertex: Point;
  hueVertex: Point;
};

export type Barycentric = {
  white: number;
  black: number;
  hue: number;
};

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

export function clampRgb(value: number): number {
  return Math.round(clamp(value, 0, 255));
}

export function roundTo(value: number, precision = 3): number {
  const scale = 10 ** precision;
  return Math.round(value * scale) / scale;
}

export function normalizeHue(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }

  const normalized = ((value % 360) + 360) % 360;
  return normalized === 360 ? 0 : normalized;
}

export function normalizeAlpha(value: number | undefined): number {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return 1;
  }

  return roundTo(clamp01(numeric), 3);
}

export function normalizeHex(value: string): string | null {
  const trimmed = String(value).trim().toLowerCase();
  const withoutHash = trimmed.startsWith("#") ? trimmed.slice(1) : trimmed;

  if (/^[0-9a-f]{3}$/.test(withoutHash)) {
    const expanded = withoutHash
      .split("")
      .map((char) => `${char}${char}`)
      .join("");
    return `#${expanded}`;
  }

  if (/^[0-9a-f]{6}$/.test(withoutHash)) {
    return `#${withoutHash}`;
  }

  return null;
}

export function normalizeHexInput(value: string): string {
  return String(value)
    .trim()
    .replace(/^#/, "")
    .replace(/[^0-9a-fA-F]/g, "")
    .slice(0, 6)
    .toUpperCase();
}

export function formatHexWithHash(value: string): string {
  const normalized = normalizeHex(value);
  return normalized ? normalized.toUpperCase() : String(value).toUpperCase();
}

export function formatHexCompact(value: string): string {
  return formatHexWithHash(value).replace(/^#/, "");
}

export function formatPercentDisplay(value: number): string {
  return `${Math.round(clamp(value, 0, 100))}%`;
}

export function formatDegreeDisplay(value: number): string {
  return `${Math.round(normalizeHue(value))}°`;
}

export function extractNumber(value: string): number | null {
  const match = String(value).match(/-?\d+(?:\.\d+)?/);
  if (!match) {
    return null;
  }

  const numeric = Number(match[0]);
  return Number.isFinite(numeric) ? numeric : null;
}

export function hexToRgb(hex: string): Rgb | null {
  const normalized = normalizeHex(hex);
  if (!normalized) {
    return null;
  }

  const parsed = Number.parseInt(normalized.slice(1), 16);
  return {
    r: (parsed >> 16) & 255,
    g: (parsed >> 8) & 255,
    b: parsed & 255,
  };
}

export function rgbToHex(rgb: Rgb): string {
  const toHex = (value: number) =>
    clampRgb(value).toString(16).padStart(2, "0");
  return `#${toHex(rgb.r)}${toHex(rgb.g)}${toHex(rgb.b)}`;
}

export function rgbToHsv(rgb: Rgb): Hsv {
  const r = clamp(rgb.r, 0, 255) / 255;
  const g = clamp(rgb.g, 0, 255) / 255;
  const b = clamp(rgb.b, 0, 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;

  let hue = 0;
  if (delta !== 0) {
    if (max === r) {
      hue = 60 * (((g - b) / delta) % 6);
    } else if (max === g) {
      hue = 60 * ((b - r) / delta + 2);
    } else {
      hue = 60 * ((r - g) / delta + 4);
    }
  }

  const saturation = max === 0 ? 0 : (delta / max) * 100;
  const value = max * 100;

  return {
    h: normalizeHue(hue),
    s: clamp(saturation, 0, 100),
    v: clamp(value, 0, 100),
  };
}

export function hsvToRgb(value: Hsv): Rgb {
  const h = normalizeHue(value.h);
  const s = clamp(value.s, 0, 100) / 100;
  const v = clamp(value.v, 0, 100) / 100;
  const c = v * s;
  const hh = h / 60;
  const x = c * (1 - Math.abs((hh % 2) - 1));

  let rPrime = 0;
  let gPrime = 0;
  let bPrime = 0;

  if (hh >= 0 && hh < 1) {
    rPrime = c;
    gPrime = x;
  } else if (hh >= 1 && hh < 2) {
    rPrime = x;
    gPrime = c;
  } else if (hh >= 2 && hh < 3) {
    gPrime = c;
    bPrime = x;
  } else if (hh >= 3 && hh < 4) {
    gPrime = x;
    bPrime = c;
  } else if (hh >= 4 && hh < 5) {
    rPrime = x;
    bPrime = c;
  } else {
    rPrime = c;
    bPrime = x;
  }

  const m = v - c;
  return {
    r: Math.round((rPrime + m) * 255),
    g: Math.round((gPrime + m) * 255),
    b: Math.round((bPrime + m) * 255),
  };
}

export function rgbToHls(rgb: Rgb): Hls {
  const r = clamp(rgb.r, 0, 255) / 255;
  const g = clamp(rgb.g, 0, 255) / 255;
  const b = clamp(rgb.b, 0, 255) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;

  let h = 0;
  const l = (max + min) / 2;
  let s = 0;

  if (delta !== 0) {
    s = delta / (1 - Math.abs(2 * l - 1));
    if (max === r) {
      h = 60 * (((g - b) / delta) % 6);
    } else if (max === g) {
      h = 60 * ((b - r) / delta + 2);
    } else {
      h = 60 * ((r - g) / delta + 4);
    }
  }

  return {
    h: normalizeHue(h),
    l: clamp01(l),
    s: clamp01(s),
  };
}

export function hlsToRgb(hls: Hls, alpha = 1): ColorState {
  const h = normalizeHue(hls.h) / 360;
  const s = clamp01(hls.s);
  const l = clamp01(hls.l);

  const hueToRgb = (p: number, q: number, t: number): number => {
    let normalized = t;
    if (normalized < 0) normalized += 1;
    if (normalized > 1) normalized -= 1;
    if (normalized < 1 / 6) return p + (q - p) * 6 * normalized;
    if (normalized < 1 / 2) return q;
    if (normalized < 2 / 3) return p + (q - p) * (2 / 3 - normalized) * 6;
    return p;
  };

  let r: number;
  let g: number;
  let b: number;

  if (s === 0) {
    r = l;
    g = l;
    b = l;
  } else {
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hueToRgb(p, q, h + 1 / 3);
    g = hueToRgb(p, q, h);
    b = hueToRgb(p, q, h - 1 / 3);
  }

  return {
    r: Math.round(r * 255),
    g: Math.round(g * 255),
    b: Math.round(b * 255),
    a: normalizeAlpha(alpha),
  };
}

export function rgbToCss(rgb: Rgb, alpha = 1): string {
  return `rgba(${clampRgb(rgb.r)}, ${clampRgb(rgb.g)}, ${clampRgb(rgb.b)}, ${normalizeAlpha(alpha)})`;
}

export function toColorState(rgb: Rgb, alpha = 1): ColorState {
  return {
    r: clampRgb(rgb.r),
    g: clampRgb(rgb.g),
    b: clampRgb(rgb.b),
    a: normalizeAlpha(alpha),
  };
}

export function createWheelGeometry(size: number, hue = 0): WheelGeometry {
  const safeSize = Math.max(1, size);
  const center = {
    x: safeSize / 2,
    y: safeSize / 2,
  };

  const outerRadius = safeSize * 0.48;
  const ringWidth = Math.min(outerRadius, Math.max(14, safeSize * 0.1));
  const innerRadius = outerRadius - ringWidth;
  const triangleRadius = innerRadius * 0.86;
  const normalizedHue = normalizeHue(hue);
  const hueVertex = pointFromAngle(center, triangleRadius, normalizedHue);
  const blackVertex = pointFromAngle(center, triangleRadius, normalizedHue + 120);
  const whiteVertex = pointFromAngle(center, triangleRadius, normalizedHue + 240);

  return {
    center,
    outerRadius,
    innerRadius,
    triangleRadius,
    whiteVertex,
    blackVertex,
    hueVertex,
  };
}

export function pointDistance(point: Point, target: Point): number {
  return Math.hypot(point.x - target.x, point.y - target.y);
}

export function angleFromCenter(point: Point, center: Point): number {
  const radians = Math.atan2(point.y - center.y, point.x - center.x);
  return normalizeHue((radians * 180) / Math.PI);
}

export function pointFromAngle(center: Point, radius: number, angle: number): Point {
  const radians = (normalizeHue(angle) * Math.PI) / 180;
  return {
    x: center.x + Math.cos(radians) * radius,
    y: center.y + Math.sin(radians) * radius,
  };
}

export function barycentricFromPoint(
  point: Point,
  a: Point,
  b: Point,
  c: Point,
): Barycentric {
  const denominator =
    (b.y - c.y) * (a.x - c.x) +
    (c.x - b.x) * (a.y - c.y);

  if (Math.abs(denominator) < 1e-8) {
    return { white: 0, black: 0, hue: 1 };
  }

  const wA =
    ((b.y - c.y) * (point.x - c.x) +
      (c.x - b.x) * (point.y - c.y)) /
    denominator;
  const wB =
    ((c.y - a.y) * (point.x - c.x) +
      (a.x - c.x) * (point.y - c.y)) /
    denominator;
  const wC = 1 - wA - wB;

  return {
    white: wA,
    black: wB,
    hue: wC,
  };
}

export function clampBarycentric(input: Barycentric): Barycentric {
  const white = Math.max(0, input.white);
  const black = Math.max(0, input.black);
  const hue = Math.max(0, input.hue);
  const total = white + black + hue;

  if (total <= 1e-8) {
    return { white: 0, black: 1, hue: 0 };
  }

  return {
    white: white / total,
    black: black / total,
    hue: hue / total,
  };
}

export function pointFromBarycentric(
  barycentric: Barycentric,
  whiteVertex: Point,
  blackVertex: Point,
  hueVertex: Point,
): Point {
  return {
    x:
      barycentric.white * whiteVertex.x +
      barycentric.black * blackVertex.x +
      barycentric.hue * hueVertex.x,
    y:
      barycentric.white * whiteVertex.y +
      barycentric.black * blackVertex.y +
      barycentric.hue * hueVertex.y,
  };
}

export function pointInTriangle(
  point: Point,
  whiteVertex: Point,
  blackVertex: Point,
  hueVertex: Point,
): boolean {
  const bary = barycentricFromPoint(point, whiteVertex, blackVertex, hueVertex);
  return bary.white >= 0 && bary.black >= 0 && bary.hue >= 0;
}

export function slToBarycentric(saturation: number, lightness: number): Barycentric {
  const s = clamp01(saturation);
  const l = clamp01(lightness);
  const remaining = 1 - s;

  return {
    white: remaining * l,
    black: remaining * (1 - l),
    hue: s,
  };
}

export function barycentricToSl(barycentric: Barycentric): {
  saturation: number;
  lightness: number;
} {
  const clamped = clampBarycentric(barycentric);
  const saturation = clamp01(clamped.hue);
  const remaining = 1 - saturation;

  if (remaining <= 1e-8) {
    return {
      saturation,
      lightness: 0.5,
    };
  }

  return {
    saturation,
    lightness: clamp01(clamped.white / remaining),
  };
}
