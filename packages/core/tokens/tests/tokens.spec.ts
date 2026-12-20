import { describe, expect, expectTypeOf, it } from "vitest";
import {
  buildTokenName,
  normalizeColorTokenValue,
  normalizeToken,
  normalizeTokenCollection,
  splitTokenPath,
  transformTokenName,
} from "../src";
import type { CoreToken, CoreTokenType } from "../src";
import { publicName, publicCssName, PUBLIC_NAMING_VERSION } from "../src/publicNaming";

describe("core token helpers", () => {
  it("places appearance channels after role and state facets in naming schema 3", () => {
    const surface = { id: "surface", family: "appearance", category: "color", owner: "surface", archetype: "surface", intent: "neutralInverse", treatment: "subtle", prominence: "low", state: "hover", property: "foreground" } as const;
    expect(PUBLIC_NAMING_VERSION).toBe("3.0.0");
    expect(publicName(surface, { prefix: "alma" })).toBe("alma.color.surface.neutralinverse.subtle.low.hover.fg");
    expect(publicCssName(publicName({ ...surface, property: "border" }, { prefix: "brand" }))).toBe("--brand-color-surface-neutralinverse-subtle-low-hover-border");
    expect(publicName({ id: "canvas", family: "appearance", category: "color", owner: "canvas", property: "background" }, { prefix: "alma" })).toBe("alma.color.canvas.bg");
    expect(publicName({ ...surface, family: "composition", owner: "button" }, { prefix: "alma" })).toBe("alma.color.composition.button.neutralinverse.subtle.low.hover.fg");
  });

  it("transforms token names", () => {
    expect(transformTokenName("color brand 500", "kebab")).toBe("color-brand-500");
    expect(transformTokenName("color brand 500", "camel")).toBe("colorBrand500");
    expect(transformTokenName("color brand 500", "pascal")).toBe("ColorBrand500");
    expect(transformTokenName("color brand 500", "snake")).toBe("color_brand_500");
  });

  it("normalizes token paths", () => {
    expect(splitTokenPath("color / brand / 500")).toEqual(["color", "brand", "500"]);
  });

  it("builds names from segments", () => {
    expect(buildTokenName(["space", "1"])).toBe("space-1");
  });

  it("normalizes rgb color values", () => {
    expect(normalizeColorTokenValue("rgb(51, 102, 255)")).toBe("#3366ff");
  });

  it("requires a supported token type in the public contract", () => {
    expectTypeOf<CoreToken["type"]>().toEqualTypeOf<CoreTokenType>();
    expectTypeOf<CoreToken>().toExtend<{ type: CoreTokenType }>();
    expectTypeOf<"unknown">().not.toExtend<CoreTokenType>();
  });

  it("preserves explicit types and opaque values while normalizing names", () => {
    const token: CoreToken = {
      path: [" brand ", ""],
      name: " 500 ",
      type: "color",
      value: { custom: "opaque" },
      meta: { source: "authored" },
    };
    const original = structuredClone(token);

    expect(normalizeToken(token)).toEqual({
      ...token,
      path: ["brand"],
      name: "500",
    });
    expect(token).toEqual(original);
  });

  it.each([undefined, null, "unknown", "", "Color", "custom", "constructor", 17])(
    "rejects an unsupported imported type: %s",
    (type) => {
      const collection = JSON.parse(JSON.stringify({
        tokens: [{ path: [], name: "example", value: 1, type }],
      }));

      expect(() => normalizeTokenCollection(collection)).toThrow(TypeError);
    },
  );
});

it("keeps reserved path segments as own data properties without modifying prototypes", async () => {
  const { assignNestedValue } = await import("../src");
  const root: Record<string, unknown> = {};
  assignNestedValue(root, ["__proto__"], "almaSecurityProbe", true);
  assignNestedValue(root, ["constructor", "prototype"], "almaSecurityProbe", true);
  expect(Object.getPrototypeOf(root)).toBe(Object.prototype);
  expect(Object.hasOwn(root, "__proto__")).toBe(true);
  expect(Object.hasOwn(root, "constructor")).toBe(true);
  expect(Object.hasOwn(Object.prototype, "almaSecurityProbe")).toBe(false);
  expect(({} as Record<string, unknown>).almaSecurityProbe).toBeUndefined();
});
