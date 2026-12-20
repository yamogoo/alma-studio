export type FoundationWarningSeverity = "info" | "warning" | "error";

export interface FoundationToken {
  name: string;
  value: unknown;
  meta?: Record<string, unknown>;
}

export interface FoundationWarning {
  code: string;
  message: string;
  severity: FoundationWarningSeverity;
}

export interface FoundationGenerationResult {
  tokens: FoundationToken[];
  warnings: FoundationWarning[];
}

export interface FoundationGenerator<TConfig> {
  generate(config: TConfig): FoundationGenerationResult;
}

export type FoundationMetricKind =
  | "spacing"
  | "sizing"
  | "roundness"
  | "stroke"
  | "elevation"
  | "zIndex"
  | "breakpoint"
  | "container";

export type FoundationGenerationModel =
  | "linear"
  | "exponential"
  | "power"
  | "preset"
  | "levels";

export type FoundationRounding = "none" | "floor" | "ceil" | number;

export interface FoundationMetricConfig {
  kind: FoundationMetricKind;
  enabled: boolean;
  model: FoundationGenerationModel;
  naming: {
    prefix: string;
    suffix?: string;
    strategy?: "numeric" | "semantic";
    semanticBase?: number;
  };
  fields: Record<string, unknown>;
}
