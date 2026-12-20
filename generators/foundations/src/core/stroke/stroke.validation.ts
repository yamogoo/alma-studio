import type { FoundationWarning } from "../shared/types.js";
import { generateStroke } from "./generateStroke.js";
import type { StrokeConfig } from "./stroke.types.js";

export function validateStrokeConfig(config: StrokeConfig): FoundationWarning[] {
  return generateStroke(config).warnings;
}
