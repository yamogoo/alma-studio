import { describe, expect, it } from "vitest";
import { buildDtcgObject, exportTokenCollection } from "../src";
import type { CoreTokenCollection } from "@alma-tokens/core-tokens";

const csgFixture: CoreTokenCollection = {
  name: "colors",
  tokens: [
    { path: ["brand"], name: "500", value: "#3366ff", type: "color" },
    { path: ["brand"], name: "600", value: "#254edb", type: "color" },
  ],
};

const fsgFixture: CoreTokenCollection = {
  name: "foundations",
  tokens: [
    { path: [], name: "space-1", value: 0, type: "spacing" },
    { path: [], name: "radius-1", value: 4, type: "radius" },
    { path: [], name: "stroke-1", value: 1, type: "stroke" },
    { path: [], name: "z-1", value: 10, type: "zIndex" },
  ],
};

describe("core token exporters", () => {
  it("exports CSS variables", () => {
    expect(exportTokenCollection({ collection: csgFixture, format: "css" }).content)
      .toContain("--brand-500: #3366ff;");
  });

  it("exports SCSS variables", () => {
    expect(exportTokenCollection({ collection: fsgFixture, format: "scss" }).content)
      .toContain("$space-1: 0px;");
  });

  it("exports flat JSON", () => {
    expect(
      exportTokenCollection({ collection: fsgFixture, format: "json" }).content,
    ).toContain('"z-1": 10');
  });

  it("exports nested DTCG JSON", () => {
    expect(
      exportTokenCollection({
        collection: csgFixture,
        format: "json",
        options: { includeMetadata: true },
      }).content,
    ).toContain('"$type": "color"');
  });

  it.each(["json", "css"] as const)("rejects untyped input before %s export", (format) => {
    const collection = JSON.parse('{"tokens":[{"path":[],"name":"example","value":1}]}');

    expect(() => exportTokenCollection({ collection, format })).toThrow(TypeError);
  });

  it("rejects unknown types in the public metadata builder", () => {
    const collection = JSON.parse('{"tokens":[{"path":[],"name":"example","value":1,"type":"unknown"}]}');

    expect(() => buildDtcgObject(collection)).toThrow(TypeError);
    expect(() => exportTokenCollection({
      collection,
      format: "json",
      options: { includeMetadata: true },
    })).toThrow(TypeError);
  });

  it("exports explicitly typed dimensionless numeric tokens", () => {
    const result = exportTokenCollection({
      collection: { tokens: [{ path: ["state"], name: "hover", value: 0.08, type: "number" }] },
      format: "json",
      options: { includeMetadata: true },
    });

    expect(JSON.parse(result.content)).toEqual({
      number: { state: { hover: { $type: "number", $value: 0.08 } } },
    });
    expect(exportTokenCollection({
      collection: { tokens: [{ path: ["state"], name: "hover", value: 0.08, type: "number" }] },
      format: "css",
    }).content).toContain("--state-hover: 0.08;");
  });

  it("exports JS and TS modules", () => {
    expect(exportTokenCollection({ collection: csgFixture, format: "js" }).content)
      .toContain("export const tokens");
    expect(exportTokenCollection({ collection: csgFixture, format: "ts" }).content)
      .toContain("as const");
    expect(exportTokenCollection({ collection: fsgFixture, format: "ts" }).content)
      .toContain('"space-1": 0');
  });

  it("warns on duplicate exported names", () => {
    const result = exportTokenCollection({
      collection: {
        tokens: [
          { path: ["a"], name: "b", value: 1, type: "number" },
          { path: ["a"], name: "b", value: 2, type: "number" },
        ],
      },
      format: "json",
    });

    expect(result.warnings?.[0]?.code).toBe("duplicate-token-name");
  });

  it.each(["swift", "android-xml", "kotlin", "lvgl"])(
    "rejects the removed %s format at runtime",
    (format) => {
      expect(() => exportTokenCollection({
        collection: csgFixture,
        // @ts-expect-error Exercise requests from untyped consumers.
        format,
      })).toThrow(`Unsupported token export format: ${format}`);
    },
  );

  it("exports fluid containers with a 100% max width", () => {
    const collection: CoreTokenCollection = {
      name: "foundations",
      tokens: [
        {
          path: [],
          name: "container-1",
          value: null,
          type: "container",
          meta: { property: "max-width", figmaValue: 320, reference: 320 },
        },
        {
          path: [],
          name: "container-padding-inline-1",
          value: 0,
          type: "container",
          meta: { property: "padding-inline", container: 320, reference: 320 },
        },
        {
          path: [],
          name: "container-6",
          value: 1320,
          type: "container",
          meta: { property: "max-width", figmaValue: 1320, reference: 1536 },
        },
      ],
    };

    expect(exportTokenCollection({ collection, format: "scss" }).content)
      .toContain("$container-1: 100%;");
    const less = exportTokenCollection({ collection, format: "less" }).content;
    expect(less).toContain("@container-1: 100%;");
    expect(less).toContain("@container-6: 1320px;");
    expect(less).toContain("@container-padding-inline-1: 0px;");
    expect(exportTokenCollection({ collection, format: "json" }).content)
      .toContain('"container-1": "100%"');
  });

  it("exports foundation tokens in ecosystem-specific formats", () => {
    const collection: CoreTokenCollection = {
      name: "foundations",
      tokens: [
        { path: [], name: "bp-1", value: 320, type: "breakpoint" },
        { path: [], name: "space-2", value: 4, type: "spacing" },
        { path: [], name: "radius-2", value: 4, type: "radius" },
        { path: [], name: "stroke-2", value: 1, type: "stroke" },
        { path: [], name: "z-2", value: 20, type: "zIndex" },
        {
          path: [],
          name: "elevation-x-1",
          value: 0,
          type: "elevation",
          meta: {
            property: "x",
            group: 1,
            composedName: "elevation-1",
            shadow: { x: 0, y: 1, blur: 3, spread: 0, opacity: 0.16 },
          },
        },
        {
          path: [],
          name: "elevation-y-1",
          value: 1,
          type: "elevation",
          meta: {
            property: "y",
            group: 1,
            composedName: "elevation-1",
            shadow: { x: 0, y: 1, blur: 3, spread: 0, opacity: 0.16 },
          },
        },
      ],
    };

    const tailwind = exportTokenCollection({ collection, format: "tailwind" }).content;
    expect(tailwind).toContain("screens");
    expect(tailwind).toContain("spacing");
    expect(tailwind).toContain("borderRadius");
    expect(tailwind).toContain("borderWidth");
    expect(tailwind).toContain("zIndex");
    expect(tailwind).toContain("boxShadow");
    expect(tailwind).not.toContain("colors");

    expect(exportTokenCollection({ collection, format: "css" }).content)
      .toContain("--elevation-1: 0px 1px 3px 0px rgba(0,0,0,.16);");
    expect(exportTokenCollection({ collection, format: "ts" }).content)
      .toContain("export const shadows");
  });
});

describe("export injection protection", () => {
  it("serializes a reserved key without changing generated object prototypes", () => {
    const collection: CoreTokenCollection = {
      tokens: [{ path: ["__proto__"], name: "example", type: "number", value: 1 }],
    };
    const output = exportTokenCollection({ collection, format: "js" }).content;
    expect(output).toContain('["__proto__"]');
    expect(Object.hasOwn(Object.prototype, "example")).toBe(false);
  });
  it.each(["css", "scss", "less"] as const)("rejects stylesheet declaration injection in %s", format => {
    const collection: CoreTokenCollection = {
      tokens: [{ path: [], name: "example", type: "color", value: "#fff; color: red" }],
    };
    expect(() => exportTokenCollection({ collection, format })).toThrow("Unsafe CSS");
  });
  it("rejects unsafe raw names, selectors and exported JavaScript identifiers", () => {
    const collection: CoreTokenCollection = {
      tokens: [{ path: [], name: "x; color: red", type: "number", value: 1 }],
    };
    expect(() => exportTokenCollection({ collection, format: "css", options: { nameTransform: "none" } })).toThrow("Invalid CSS token name");
    expect(() => exportTokenCollection({ collection: csgFixture, format: "css", options: { cssSelector: ":root {} body" } })).toThrow("Unsafe CSS");
    expect(() => exportTokenCollection({ collection: csgFixture, format: "js", options: { colorObjectName: "tokens = 1; export const other" } })).toThrow("Invalid JavaScript");
  });
  it("preserves a quoted CSS value containing delimiters", () => {
    const collection: CoreTokenCollection = {
      tokens: [{ path: [], name: "example", type: "color", value: 'url("data:image/png;base64,AAAA")' }],
    };
    expect(exportTokenCollection({ collection, format: "css" }).content).toContain('url("data:image/png;base64,AAAA")');
  });
});
