import { validateNaming } from "../naming/naming.js";
import type { FoundationWarning } from "../shared/types.js";
import {
  validateAscendingList,
  validateNumericList,
  validateUniqueList,
} from "../validation/validation.helpers.js";
import type { BreakpointConfig } from "./breakpoint.types.js";

export function validateBreakpointConfig(config: BreakpointConfig): FoundationWarning[] {
  return [
    ...validateNaming(config.naming),
    ...validateNumericList(config.values, "Breakpoint"),
    ...validateAscendingList(config.values, "Breakpoint"),
    ...validateUniqueList(config.values, "Breakpoint"),
  ];
}
