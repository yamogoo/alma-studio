import type { CoreTokenCollection, TokenNameTransform } from "@alma-tokens/core-tokens";

export type TokenExportFormat =
  | "css"
  | "scss"
  | "less"
  | "json"
  | "js"
  | "ts"
  | "tailwind";

export interface TokenExportOptions {
  nameTransform?: TokenNameTransform;
  prefix?: string;
  includeComments?: boolean;
  includeMetadata?: boolean;
  outputMode?: "flat" | "nested";
  cssSelector?: string;
  colorObjectName?: string;
}

export interface TokenExportInput {
  collection: CoreTokenCollection;
  format: TokenExportFormat;
  options?: TokenExportOptions;
}

export interface TokenExportResult {
  format: TokenExportFormat;
  content: string;
  filename?: string;
  mimeType?: string;
  warnings?: TokenExportWarning[];
  meta?: Record<string, unknown>;
}

export interface TokenExportWarning {
  code: string;
  message: string;
  severity: "info" | "warning" | "error";
  path?: string;
}
