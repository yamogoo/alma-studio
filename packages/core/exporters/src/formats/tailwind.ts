import type { CoreTokenCollection } from "@alma-tokens/core-tokens";
import {
  buildNestedCssObject,
  stylesheetValue,
  collectComposedElevationTokens,
  formatObjectLiteral,
  formatWebTokenValue,
  getTokenExportName,
  isContainerMaxWidthToken,
  isContainerPaddingInlineToken,
  isFoundationCollection,
} from "../shared";

export function exportTailwind(collection: CoreTokenCollection): string {
  if (isFoundationCollection(collection)) {
    return exportFoundationTailwind(collection);
  }

  return `module.exports = ${formatObjectLiteral({
    theme: {
      extend: {
        colors: buildNestedCssObject(collection),
      },
    },
  })};`;
}

function exportFoundationTailwind(collection: CoreTokenCollection): string {
  const screens: Record<string, unknown> = {};
  const spacing: Record<string, unknown> = {};
  const maxWidth: Record<string, unknown> = {};
  const borderRadius: Record<string, unknown> = {};
  const borderWidth: Record<string, unknown> = {};
  const zIndex: Record<string, unknown> = {};
  const boxShadow = Object.fromEntries(
    collectComposedElevationTokens(collection).map((token) => [token.name, token.value]),
  );

  collection.tokens.forEach((token) => {
    const name = getTokenExportName(token);

    switch (token.type) {
      case "breakpoint":
        screens[name] = stylesheetValue(formatWebTokenValue(token), "css");
        break;
      case "spacing":
      case "sizing":
        spacing[name] = stylesheetValue(formatWebTokenValue(token), "css");
        break;
      case "radius":
        borderRadius[name] = stylesheetValue(formatWebTokenValue(token), "css");
        break;
      case "stroke":
        borderWidth[name] = stylesheetValue(formatWebTokenValue(token), "css");
        break;
      case "zIndex":
        zIndex[name] = stylesheetValue(String(token.value), "css");
        break;
      case "container":
        if (isContainerMaxWidthToken(token)) {
          maxWidth[name] = stylesheetValue(formatWebTokenValue(token), "css");
        } else if (isContainerPaddingInlineToken(token)) {
          spacing[name] = stylesheetValue(formatWebTokenValue(token), "css");
        }
        break;
    }
  });

  return `module.exports = ${formatObjectLiteral({
    theme: {
      ...(Object.keys(screens).length ? { screens } : {}),
      extend: withoutEmptyObjects({
        spacing,
        maxWidth,
        borderRadius,
        borderWidth,
        zIndex,
        boxShadow,
      }),
    },
  })};`;
}

function withoutEmptyObjects<T extends Record<string, Record<string, unknown>>>(
  value: T,
): Partial<T> {
  return Object.fromEntries(
    Object.entries(value).filter(([, entry]) => Object.keys(entry).length > 0),
  ) as Partial<T>;
}
