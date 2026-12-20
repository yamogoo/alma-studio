import { generateTokenName } from "../naming/naming.js";
import type { NamingConfig } from "../naming/naming.types.js";
import type { FoundationToken } from "./types.js";

const semanticLabels = [
  "3xs",
  "2xs",
  "xs",
  "sm",
  "md",
  "lg",
  "xl",
  "2xl",
  "3xl",
  "4xl",
  "5xl",
  "6xl",
  "7xl",
  "8xl",
  "9xl",
];
const semanticMdIndex = semanticLabels.indexOf("md");

export function numericValuesToTokens(
  values: readonly number[],
  naming: NamingConfig,
  startIndex = 1,
): FoundationToken[] {
  const semanticBaseIndex = getSemanticBaseIndex(values, naming.semanticBase);

  return values.map((value, index) => ({
    name: generateTokenName({
      ...naming,
      index: index + startIndex,
      label: getSemanticLabel(index, semanticBaseIndex),
    }),
    value,
  }));
}

function getSemanticBaseIndex(
  values: readonly number[],
  semanticBase?: number,
): number {
  if (values.length === 0) {
    return 0;
  }

  if (semanticBase === undefined || !Number.isFinite(semanticBase)) {
    return Math.min(semanticMdIndex, values.length - 1);
  }

  return values.reduce((closestIndex, value, index) => {
    const closestValue = values[closestIndex] ?? value;
    return Math.abs(value - semanticBase) < Math.abs(closestValue - semanticBase)
      ? index
      : closestIndex;
  }, 0);
}

function getSemanticLabel(index: number, baseIndex: number): string {
  const labelIndex = semanticMdIndex + index - baseIndex;

  if (labelIndex >= 0 && labelIndex < semanticLabels.length) {
    return semanticLabels[labelIndex] ?? String(index);
  }

  return labelIndex < 0
    ? `${3 + Math.abs(labelIndex)}xs`
    : `${labelIndex - semanticMdIndex - 1}xl`;
}
