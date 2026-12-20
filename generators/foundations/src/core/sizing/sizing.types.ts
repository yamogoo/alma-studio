import type { SpacingExponentialConfig, SpacingLinearConfig } from "../spacing/spacing.types.js";

export type SizingLinearConfig = SpacingLinearConfig;
export type SizingExponentialConfig = SpacingExponentialConfig;
export type SizingConfig = SizingLinearConfig | SizingExponentialConfig;
