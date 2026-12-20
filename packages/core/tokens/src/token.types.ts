export const CORE_TOKEN_TYPES = Object.freeze([
  "color",
  "number",
  "spacing",
  "sizing",
  "radius",
  "stroke",
  "elevation",
  "zIndex",
  "breakpoint",
  "container",
  "typography",
  "motion",
] as const);

export type CoreTokenType = (typeof CORE_TOKEN_TYPES)[number];

export interface CoreToken {
  path: string[];
  name: string;
  value: unknown;
  type: CoreTokenType;
  description?: string;
  meta?: Record<string, unknown>;
}

export interface CoreTokenCollection {
  name?: string;
  tokens: CoreToken[];
  meta?: Record<string, unknown>;
}
