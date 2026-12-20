import { validateNaming } from "../naming/naming.js";
import { formatFoundationNumber } from "../shared/math.js";
import type { FoundationWarning } from "../shared/types.js";
import {
  createValidationWarning,
  validateAscendingList,
  validateNumericList,
} from "../validation/validation.helpers.js";
import type { ContainerConfig } from "./container.types.js";

export function validateContainerConfig(config: ContainerConfig): FoundationWarning[] {
  const values = config.items.map((item) => item.value);
  const references = config.items.map((item) => item.reference);
  const warnings: FoundationWarning[] = [
    ...validateNaming(config.naming),
    ...validateNumericList(values, "Container"),
    ...validateNumericList(references, "Reference"),
    ...validateAscendingList(values, "Container"),
  ];

  config.items.forEach((item, index) => {
    if (item.value > item.reference) {
      warnings.push(
        createValidationWarning(
          "container-exceeds-reference",
          `Container ${index + 1} must not exceed reference ${formatFoundationNumber(item.reference)}.`,
        ),
      );
    }
  });

  return warnings;
}
