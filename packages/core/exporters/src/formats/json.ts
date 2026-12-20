import type { CoreTokenCollection } from "@alma-tokens/core-tokens";
import type { TokenExportOptions } from "../exporter.types";
import { buildDtcgObject, buildFlatObject, buildNestedObject } from "../shared";

export function exportJson(
  collection: CoreTokenCollection,
  options: TokenExportOptions = {},
): string {
  if (options.includeMetadata) {
    return JSON.stringify(buildDtcgObject(collection), null, 2);
  }

  return JSON.stringify(
    options.outputMode === "nested"
      ? buildNestedObject(collection)
      : buildFlatObject(collection, options),
    null,
    2,
  );
}
