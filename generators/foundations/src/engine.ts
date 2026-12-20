// Alma generation algorithms, copyright 2026 Misha Grebennikov; MIT licensed.
import type { GeneratorInputs, FoundationToken } from "../../types.js";
import {generateAlmaFoundations} from "./core/alma/almaSchema.js";

/** Thin Core wrapper. Platform profiles change values, never the token vocabulary. */
export function generateFoundations(
  c: GeneratorInputs["foundations"],
): FoundationToken[] {
  const core = generateAlmaFoundations({
    platform:
      c.profile === "desktop-modern-ide"
        ? "desktop-modern-ide"
        : c.profile === "hmi"
          ? "hmi"
          : c.profile === "desktop"
            ? "desktop"
            : c.profile === "android-material3"
              ? "android-material3"
              : c.profile === "ios"
                ? "mobile"
                : "web",
    spacingBase: c.spacingBase,
    sizingBase: c.sizingBase,
    radiusBase: c.radiusBase,
    strokeBase: c.strokeBase,
    elevation: c.elevation,
  });
  const opacity = [
    ...new Set(
      c.alphaSteps
        .map((step) => Math.round(step))
        .filter((step) => Number.isFinite(step) && step >= 0 && step <= 100),
    ),
  ]
    .sort((a, b) => a - b)
    .map((step) => ({
      name: `opacity/${step}`,
      value: step / 100,
      kind: "opacity",
    }));
  return [
    ...core
      .filter(
        (token) =>
          !["alpha", "opacity"].includes(String(token.meta?.module)) &&
          !token.name.startsWith("alpha/") &&
          !token.name.startsWith("opacity/"),
      )
      .map((token) => ({
        name: token.name,
        value:
          c.values?.[token.name] ??
          (["spacing", "sizing"].includes(String(token.meta?.module))
            ? Math.round(Number(token.value))
            : Number(token.value)),
        kind: String(token.meta?.module ?? token.name.split("/")[0]),
      })),
    ...opacity,
  ];
}
