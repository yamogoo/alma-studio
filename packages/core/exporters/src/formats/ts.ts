import type { CoreTokenCollection } from "@alma-tokens/core-tokens";
import type { TokenExportOptions } from "../exporter.types";
import {
  buildNestedObject,
  collectComposedElevationTokens,
  formatObjectLiteral,
  exportedVariableName,
  isFoundationCollection,
} from "../shared";

export function exportTs(
  collection: CoreTokenCollection,
  options: TokenExportOptions = {},
): string {
  const name = exportedVariableName(options.colorObjectName ?? "tokens");
  const tokensExport = `export const ${name} = ${formatObjectLiteral(buildNestedObject(collection))} as const;`;

  if (!isFoundationCollection(collection)) {
    return tokensExport;
  }

  const shadows = Object.fromEntries(
    collectComposedElevationTokens(collection).map((token) => [token.name, token.value]),
  );

  return Object.keys(shadows).length
    ? [tokensExport, "", `export const shadows = ${formatObjectLiteral(shadows)} as const;`].join("\n")
    : tokensExport;
}
