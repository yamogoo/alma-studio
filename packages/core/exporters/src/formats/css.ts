import type { CoreTokenCollection } from "@alma-tokens/core-tokens";
import type { TokenExportOptions } from "../exporter.types";
import {
  collectComposedElevationTokens,
  assertCssTokenName,
  assertCssFragment,
  stylesheetValue,
  formatWebTokenValue,
  getTokenExportName,
} from "../shared";

export function exportCss(
  collection: CoreTokenCollection,
  options: TokenExportOptions = {},
): string {
  const selector = assertCssFragment(options.cssSelector ?? ":root");
  const lines = collection.tokens.map(
    (token) => `  --${assertCssTokenName(getTokenExportName(token, options))}: ${stylesheetValue(formatWebTokenValue(token), "css")};`,
  );
  const shadowLines = collectComposedElevationTokens(collection).map(
    (token) => `  --${assertCssTokenName(token.name)}: ${stylesheetValue(token.value, "css")};`,
  );

  return [selector + " {", ...lines, ...shadowLines, "}"].join("\n");
}
