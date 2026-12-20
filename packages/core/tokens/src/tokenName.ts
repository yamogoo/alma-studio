export type TokenNameTransform = "kebab" | "camel" | "pascal" | "snake" | "none";

export function slugifyTokenSegment(value: string): string {
  return value
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
}

export function transformTokenName(
  value: string,
  transform: TokenNameTransform = "kebab",
): string {
  if (transform === "none") {
    return value;
  }

  const parts = value
    .split(/[^A-Za-z0-9]+|(?<=[a-z0-9])(?=[A-Z])/g)
    .map((part) => part.trim())
    .filter(Boolean);

  if (!parts.length) {
    return "";
  }

  switch (transform) {
    case "camel":
      return toCamelCase(parts);
    case "pascal":
      return toPascalCase(parts);
    case "snake":
      return parts.map((part) => part.toLowerCase()).join("_");
    case "kebab":
    default:
      return parts.map((part) => part.toLowerCase()).join("-");
  }
}

export function buildTokenName(
  segments: string[],
  transform: TokenNameTransform = "kebab",
): string {
  return transformTokenName(segments.filter(Boolean).join("-"), transform);
}

export function toPascalCase(partsOrValue: string[] | string): string {
  const parts = Array.isArray(partsOrValue)
    ? partsOrValue
    : partsOrValue.split(/[^A-Za-z0-9]+/).filter(Boolean);

  if (!parts.length) {
    return "Token";
  }

  return parts
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join("");
}

export function toCamelCase(partsOrValue: string[] | string): string {
  const pascal = toPascalCase(partsOrValue);
  return pascal.charAt(0).toLowerCase() + pascal.slice(1);
}
