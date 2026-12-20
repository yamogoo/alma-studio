import {
  assignNestedValue,
  assertCssFragment,
  assertCssTokenName,
  assertCoreTokenType,
  buildTokenName,
  isRecord,
  slugifyTokenSegment,
  toCamelCase,
  toPascalCase,
  type CoreToken,
  type CoreTokenCollection,
} from "@alma-tokens/core-tokens";
import type { TokenExportFormat, TokenExportOptions, TokenExportWarning } from "./exporter.types";

export function getTokenExportName(
  token: CoreToken,
  options: TokenExportOptions = {},
): string {
  const segments = [
    ...(options.prefix ? [options.prefix] : []),
    ...token.path,
    token.name,
  ];

  return buildTokenName(segments, options.nameTransform ?? "kebab");
}

export function formatTokenValue(token: CoreToken): string {
  if (typeof token.value === "number") {
    return shouldUsePxUnit(token) ? `${formatNumber(token.value)}px` : formatNumber(token.value);
  }

  if (typeof token.value === "string") {
    return token.value;
  }

  if (isElevationValue(token.value)) {
    return formatElevationValue(token.value);
  }

  return JSON.stringify(token.value);
}

export function formatWebTokenValue(token: CoreToken): string {
  if (isFluidContainerMaxWidth(token)) {
    return "100%";
  }

  return formatTokenValue(token);
}

export function tokenToObjectValue(token: CoreToken): unknown {
  if (isFluidContainerMaxWidth(token)) {
    return "100%";
  }

  return token.value;
}

export function tokenToCssObjectValue(token: CoreToken): unknown {
  if (isFluidContainerMaxWidth(token)) {
    return "100%";
  }

  if (typeof token.value === "string") return assertCssFragment(token.value);
  return typeof token.value === "number" && shouldUsePxUnit(token)
    ? `${formatNumber(token.value)}px`
    : token.value;
}

export function buildFlatObject(
  collection: CoreTokenCollection,
  options: TokenExportOptions = {},
): Record<string, unknown> {
  return Object.fromEntries(
    collection.tokens.map((token) => [getTokenExportName(token, options), tokenToObjectValue(token)]),
  );
}

export function buildNestedObject(collection: CoreTokenCollection): Record<string, unknown> {
  const root: Record<string, unknown> = {};

  collection.tokens.forEach((token) => {
    assignNestedValue(root, token.path, token.name, tokenToObjectValue(token));
  });

  return root;
}

export function buildNestedCssObject(collection: CoreTokenCollection): Record<string, unknown> {
  const root: Record<string, unknown> = {};

  collection.tokens.forEach((token) => {
    assignNestedValue(root, token.path, token.name, tokenToCssObjectValue(token));
  });

  return root;
}

export function buildDtcgObject(collection: CoreTokenCollection): Record<string, unknown> {
  const root: Record<string, unknown> = {};

  collection.tokens.forEach((token) => {
    assertCoreTokenType(token.type);
    const type = token.type;
    if (!root[type]) {
      root[type] = {};
    }

    assignNestedValue(root[type] as Record<string, unknown>, token.path, token.name, {
      $type: type,
      $value: tokenToObjectValue(token),
      ...(token.description ? { $description: token.description } : {}),
    });
  });

  return root;
}

export function formatObjectLiteral(value: unknown, depth = 0): string {
  if (typeof value === "string") {
    const encoded = JSON.stringify(value).slice(1, -1).replaceAll("'","\\'").replaceAll("\u2028", "\\u2028").replaceAll("\u2029", "\\u2029");
    return `'${encoded}'`;
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  if (Array.isArray(value)) {
    const entries = JSON.parse(JSON.stringify(value)) as unknown[];
    return `[${entries.map(entry => formatObjectLiteral(entry, depth)).join(", ")}]`;
  }
  if (!isRecord(value)) {
    return JSON.stringify(value);
  }

  const entries = Object.entries(value);
  if (!entries.length) {
    return "{}";
  }

  const indent = "  ".repeat(depth);
  const childIndent = "  ".repeat(depth + 1);

  return [
    "{",
    entries
      .map(
        ([key, entryValue]) =>
          `${childIndent}${formatObjectKey(key)}: ${formatObjectLiteral(
            entryValue,
            depth + 1,
          )}`,
      )
      .join(",\n"),
    `${indent}}`,
  ].join("\n");
}

export function formatObjectKey(key: string): string {
  if (key === "__proto__") return `[${JSON.stringify(key)}]`;
  if (/^(?:[$A-Z_][0-9A-Z_$]*|[$A-Z_a-z][0-9A-Z_a-z$]*)$/i.test(key)) {
    return key;
  }

  if (/^(?:0|[1-9]\d*)$/.test(key)) {
    return key;
  }

  return JSON.stringify(key);
}

export function exportedVariableName(name: string): string {
  if (!/^[$_\p{ID_Start}][$\u200c\u200d\p{ID_Continue}]*$/u.test(name)) throw new Error("Invalid JavaScript export identifier.");
  return name;
}

export function stylesheetValue(value: string, format: "css" | "scss" | "less"): string {
  return assertCssFragment(value, format !== "css");
}

export { assertCssFragment, assertCssTokenName };

export function getMimeType(format: TokenExportFormat): string {
  switch (format) {
    case "scss":
      return "text/x-scss;charset=utf-8";
    case "less":
      return "text/x-less;charset=utf-8";
    case "css":
      return "text/css;charset=utf-8";
    case "ts":
      return "text/typescript;charset=utf-8";
    case "js":
    case "tailwind":
      return "text/javascript;charset=utf-8";
    case "json":
      return "application/json;charset=utf-8";
    default:
      throw new TypeError(`Unsupported token export format: ${format}`);
  }
}

export function getFileExtension(format: TokenExportFormat): string {
  switch (format) {
    case "tailwind":
      return "tailwind.js";
    case "scss":
    case "less":
    case "css":
    case "ts":
    case "js":
    case "json":
      return format;
    default:
      throw new TypeError(`Unsupported token export format: ${format}`);
  }
}

export function collectDuplicateNameWarnings(
  collection: CoreTokenCollection,
  options: TokenExportOptions,
): TokenExportWarning[] {
  const seen = new Map<string, CoreToken>();
  const warnings: TokenExportWarning[] = [];

  collection.tokens.forEach((token) => {
    const name = getTokenExportName(token, options);
    const existing = seen.get(name);

    if (existing) {
      warnings.push({
        code: "duplicate-token-name",
        message: `Duplicate exported token name "${name}".`,
        severity: "warning",
        path: [...token.path, token.name].join("/"),
      });
      return;
    }

    seen.set(name, token);
  });

  return warnings;
}

export { slugifyTokenSegment, toCamelCase, toPascalCase };

export function isFoundationToken(token: CoreToken): boolean {
  return (
    token.type === "spacing" ||
    token.type === "sizing" ||
    token.type === "radius" ||
    token.type === "stroke" ||
    token.type === "elevation" ||
    token.type === "zIndex" ||
    token.type === "breakpoint" ||
    token.type === "container"
  );
}

export function isFoundationCollection(collection: CoreTokenCollection): boolean {
  return collection.tokens.some(isFoundationToken);
}

export function formatElevationShadowValue(value: unknown): string {
  if (!isElevationValue(value)) {
    return String(value);
  }

  const layers = Array.isArray(value.layers) && value.layers.length > 0
    ? value.layers
    : [value];

  return layers.map(formatElevationShadowLayer).join(", ");
}

export function collectComposedElevationTokens(
  collection: CoreTokenCollection,
): Array<{ name: string; value: string }> {
  const groups = new Map<string, { baseName: string; value: Record<string, unknown> }>();

  collection.tokens.forEach((token) => {
    if (token.type !== "elevation") {
      return;
    }

    const shadow = token.meta?.shadow;
    const group = token.meta?.group;
    const property = token.meta?.property;

    if (isElevationValue(shadow) && (typeof group === "string" || typeof group === "number")) {
      const groupKey = String(group);
      const baseName = String(token.meta?.composedName ?? `elevation-${groupKey}`);
      groups.set(groupKey, { baseName, value: shadow });
      return;
    }

    if (
      typeof token.value === "number" &&
      typeof property === "string" &&
      ["x", "y", "blur", "spread", "opacity"].includes(property) &&
      (typeof group === "string" || typeof group === "number")
    ) {
      const groupKey = String(group);
      const existing = groups.get(groupKey) ?? {
        baseName: String(token.meta?.composedName ?? `elevation-${groupKey}`),
        value: {},
      };
      existing.value[property] = token.value;
      groups.set(groupKey, existing);
    }
  });

  return Array.from(groups.values()).map((group) => ({
    name: group.baseName,
    value: formatElevationShadowValue(group.value),
  }));
}

export function isContainerMaxWidthToken(token: CoreToken): boolean {
  return token.meta?.property === "max-width";
}

export function isContainerPaddingInlineToken(token: CoreToken): boolean {
  return token.meta?.property === "padding-inline";
}

export function isFluidContainerMaxWidth(token: CoreToken): boolean {
  return isContainerMaxWidthToken(token) && token.value === null;
}

function shouldUsePxUnit(token: CoreToken): boolean {
  return (
    token.type === "spacing" ||
    token.type === "sizing" ||
    token.type === "radius" ||
    token.type === "stroke" ||
    token.type === "elevation" ||
    token.type === "breakpoint" ||
    token.type === "container"
  );
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(4)));
}

function isElevationValue(value: unknown): value is {
  x?: number;
  y?: number;
  blur?: number;
  spread?: number;
  opacity?: number;
  layers?: Array<{
    x?: number;
    y?: number;
    blur?: number;
    spread?: number;
    opacity?: number;
  }>;
} {
  return isRecord(value) && ("blur" in value || "opacity" in value);
}

function formatElevationValue(value: {
  x?: number;
  y?: number;
  blur?: number;
  spread?: number;
  opacity?: number;
}): string {
  return formatElevationShadowValue(value);
}

function formatElevationShadowLayer(value: {
  x?: number;
  y?: number;
  blur?: number;
  spread?: number;
  opacity?: number;
}): string {
  return `${formatNumber(Number(value.x ?? 0))}px ${formatNumber(Number(value.y ?? 0))}px ${formatNumber(Number(value.blur ?? 0))}px ${formatNumber(Number(value.spread ?? 0))}px rgba(0,0,0,${formatAlpha(Number(value.opacity ?? 0.16))})`;
}

function formatAlpha(value: number): string {
  const formatted = formatNumber(value);
  return formatted.startsWith("0.") ? formatted.slice(1) : formatted;
}
