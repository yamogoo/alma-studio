import { numericValuesToTokens } from "../shared/tokens.js";
import type { FoundationGenerationResult } from "../shared/types.js";
import { hasBlockingWarnings } from "../validation/validation.helpers.js";
import { validateContainerConfig } from "./container.validation.js";
import type { ContainerConfig } from "./container.types.js";

export function generateContainer(config: ContainerConfig): FoundationGenerationResult {
  const warnings = validateContainerConfig(config);
  const items = config.items;
  const containerValues = items.map((item) => item.value);
  const containerTokens = numericValuesToTokens(
    containerValues,
    config.naming,
  ).map((token, index) => {
    const item = items[index];
    const container = item?.value ?? Number(token.value);
    const reference = item?.reference ?? container;
    const isOpenEndedContainer = index === items.length - 1;

    return {
      name: token.name,
      value: isOpenEndedContainer ? container : null,
      meta: {
        reference,
        figmaValue: container,
        property: "max-width",
      },
    };
  });
  const paddingTokens = numericValuesToTokens(containerValues, {
    ...config.naming,
    prefix: `${config.naming.prefix.trim()}-padding-inline`,
  }).map((token, index) => {
    const item = items[index];
    const reference = item?.reference ?? Number(token.value);
    const container = item?.value ?? Number(token.value);

    return {
      name: token.name,
      value: Math.max(0, (reference - container) / 2),
      meta: {
        reference,
        container,
        property: "padding-inline",
      },
    };
  });

  return {
    tokens: hasBlockingWarnings(warnings)
      ? []
      : containerTokens.flatMap((token, index) => [
          token,
          paddingTokens[index] ?? token,
        ]),
    warnings,
  };
}
