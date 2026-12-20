import { normalizeTokenCollection } from "@alma-tokens/core-tokens";
import type { TokenExportInput, TokenExportResult } from "./exporter.types";
import { exportCss } from "./formats/css";
import { exportJson } from "./formats/json";
import { exportJs } from "./formats/js";
import { exportLess } from "./formats/less";
import { exportScss } from "./formats/scss";
import { exportTailwind } from "./formats/tailwind";
import { exportTs } from "./formats/ts";
import {
  collectDuplicateNameWarnings,
  getFileExtension,
  getMimeType,
  slugifyTokenSegment,
} from "./shared";

export function exportTokenCollection(input: TokenExportInput): TokenExportResult {
  const collection = normalizeTokenCollection(input.collection);
  const options = input.options ?? {};
  const warnings = collectDuplicateNameWarnings(collection, options);
  const content = exportContent(input.format, collection, options);
  const baseName = slugifyTokenSegment(collection.name ?? "tokens") || "tokens";
  const filename = `${baseName}.${getFileExtension(input.format)}`;

  return {
    format: input.format,
    content,
    filename,
    mimeType: getMimeType(input.format),
    warnings,
    meta: {
      tokenCount: collection.tokens.length,
      lineCount: content.split("\n").length,
    },
  };
}

function exportContent(
  format: TokenExportInput["format"],
  collection: ReturnType<typeof normalizeTokenCollection>,
  options: NonNullable<TokenExportInput["options"]>,
): string {
  switch (format) {
    case "scss":
      return exportScss(collection, options);
    case "less":
      return exportLess(collection, options);
    case "css":
      return exportCss(collection, options);
    case "ts":
      return exportTs(collection, options);
    case "js":
      return exportJs(collection, options);
    case "tailwind":
      return exportTailwind(collection);
    case "json":
      return exportJson(collection, options);
    default:
      throw new TypeError(`Unsupported token export format: ${format}`);
  }
}
