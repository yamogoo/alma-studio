import type { CoreTokenCollection } from "@alma-tokens/core-tokens";
import type { TokenExportOptions } from "../exporter.types";
import {
  collectComposedElevationTokens,
  assertCssTokenName,
  stylesheetValue,
  formatWebTokenValue,
  getTokenExportName,
} from "../shared";

export function exportScss(
  collection: CoreTokenCollection,
  options: TokenExportOptions = {},
): string {
  return collection.tokens
    .map((token) => `$${assertCssTokenName(getTokenExportName(token, options))}: ${stylesheetValue(formatWebTokenValue(token), "scss")};`)
    .concat(collectComposedElevationTokens(collection).map((token) => `$${assertCssTokenName(token.name)}: ${stylesheetValue(token.value, "scss")};`))
    .join("\n");
}
