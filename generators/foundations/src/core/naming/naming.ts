import type { FoundationWarning } from "../shared/types.js";
import type { TokenNameConfig, NamingConfig } from "./naming.types.js";

export function generateTokenName(config: TokenNameConfig): string {
  const prefix = config.prefix.trim();
  const suffix = config.suffix?.trim() ?? "";
  const tokenLabel = config.strategy === "semantic" && config.label
    ? config.label
    : String(config.index);

  return suffix
    ? `${prefix}-${tokenLabel}-${suffix}`
    : `${prefix}-${tokenLabel}`;
}

export function validateNaming(config: NamingConfig): FoundationWarning[] {
  return config.prefix.trim()
    ? []
    : [
        {
          code: "prefix-required",
          message: "Prefix is required.",
          severity: "error",
        },
      ];
}
