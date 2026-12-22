import { describe, expect, it } from "vitest";
import {
  ALMA_FOUNDATION_MODULE_COUNTS,
  ALMA_FOUNDATION_MODULE_SCHEMA,
  ALMA_FOUNDATION_TOKEN_COUNT,
  ALMA_FOUNDATION_TOKEN_IDS,
  ALMA_FOUNDATION_PROFILES,
  breakpointPresets,
  defaultContainerItems,
  generateBreakpoint,
  generateContainer,
  generateElevation,
  generateExponentialScale,
  generateLinearScale,
  generateAlmaFoundations,
  generatePowerScale,
  generateTokenName,
  generateZIndex,
  roundFoundationValue,
} from "../src/core/index.js";

describe("core foundations", () => {
  it("keeps versioned sizing inventories consistent across each active platform profile", () => {
    const platforms = ["desktop", "mobile", "hmi"] as const;
    const elevations = ["soft", "medium", "strong"] as const;
    const variants = platforms.flatMap((platform, platformIndex) =>
      elevations.map((elevation, elevationIndex) => generateAlmaFoundations({
        platform,
        elevation,
        spacingBase: 1 + platformIndex * .25,
        sizingBase: 12 + elevationIndex * 7,
        radiusBase: platformIndex === 0 ? 0 : 6 + platformIndex * 5,
        strokeBase: 0.5 + elevationIndex,
      })),
    );

    for (const [index,tokens] of variants.entries()) {
      const platform=platforms[Math.floor(index/elevations.length)];
      const profile=ALMA_FOUNDATION_PROFILES[platform];
      const ids=Object.values(profile.modules).flat();
      expect(tokens).toHaveLength(ids.length);
      expect(tokens.map((token) => token.name)).toEqual(ids);
      expect(tokens.every((token) => token.meta?.valueType === "number")).toBe(true);
      expect(Object.fromEntries(Object.entries(profile.modules).map(
        ([module, names]) => [module, tokens.filter((token) => token.meta?.module === module).length === names.length],
      ))).toEqual(Object.fromEntries(Object.keys(ALMA_FOUNDATION_MODULE_COUNTS).map((module) => [module, true])));
      expect(tokens.find((token) => token.name === "sizing/0")?.value).toBe(0);
      const strokeBase=Number(tokens.find((token)=>token.name==="strokeWidth/2")?.value);expect(tokens.filter((token)=>token.meta?.module==="strokeWidth").map((token)=>Number(token.value)/strokeBase)).toEqual([.5,1,1.5,2]);
    }

    expect(new Set(variants.map((tokens) => JSON.stringify(tokens.map((token) => token.value)))).size)
      .toBeGreaterThan(1);
    expect(new Set(ALMA_FOUNDATION_TOKEN_IDS).size).toBe(ALMA_FOUNDATION_TOKEN_COUNT);
    expect(Object.isFrozen(ALMA_FOUNDATION_MODULE_SCHEMA)).toBe(true);
    expect(Object.values(ALMA_FOUNDATION_MODULE_SCHEMA).every(Object.isFrozen)).toBe(true);
  });
  it("keeps wide sizing independent of the numeric sizing scale", () => {
    for (const platform of Object.keys(ALMA_FOUNDATION_PROFILES) as Array<keyof typeof ALMA_FOUNDATION_PROFILES>) {
      const tokens = generateAlmaFoundations({platform, elevation: "medium", spacingBase: 1, sizingBase: 1.125, radiusBase: 8, strokeBase: 1});
      expect(tokens.filter(token => token.name === "sizing/wide").map(token => token.value)).toEqual([136]);
    }
  });
  it("keeps three blur radii independent of sizing in every profile", () => {
    for (const platform of Object.keys(ALMA_FOUNDATION_PROFILES) as Array<keyof typeof ALMA_FOUNDATION_PROFILES>) {
      const tokens = generateAlmaFoundations({platform, elevation: "medium", spacingBase: 1, sizingBase: 3, radiusBase: 8, strokeBase: 2});
      const blur = tokens.filter(token => token.meta?.module === "blur");
      expect(blur.map(token => token.name)).toEqual(["blur/1", "blur/2", "blur/3"]);
      expect(blur.map(token => token.value)).toEqual([12, 16, 24]);
    }
  });
  it("preserves Web sizing and inserts 12px in desktop, mobile and modern IDE sizing",()=>{
    const config={elevation:"soft" as const,spacingBase:1,sizingBase:1,radiusBase:8,strokeBase:1};
    const expected={web:[0,4,8,12,16,24,32,36,40,56],desktop:[0,4,8,12,16,24,28,36,44,56],mobile:[0,4,8,12,16,24,32,44,48,64],hmi:[0,4,8,12,16,24,32,48,56,72,96],"desktop-modern-ide":[0,4,8,12,16,24,28,36,44,56]};
    for(const platform of Object.keys(expected) as Array<keyof typeof expected>){
      const tokens=generateAlmaFoundations({...config,platform});
      expect(tokens.filter(token=>token.name.startsWith("sizing/")).map(token=>token.value)).toEqual([...expected[platform],136]);
      expect(ALMA_FOUNDATION_PROFILES[platform].version).toBe(platform==="desktop-modern-ide"?4:8);
    }
  });
  it("materializes the independent versioned android-material3 profile",()=>{const profile=ALMA_FOUNDATION_PROFILES["android-material3"],tokens=generateAlmaFoundations({platform:"android-material3",elevation:"medium",spacingBase:9,sizingBase:9,radiusBase:9,strokeBase:9});expect(profile.version).toBe(3);expect(tokens).toHaveLength(102);expect(profile.modules.sizing).toHaveLength(22);expect(profile.modules.motionDuration).toHaveLength(16);expect(tokens.find(token=>token.name==="sizing/19")?.value).toBe(88);expect(tokens.find(token=>token.name==="radius/6")?.value).toBe(28);expect(tokens.find(token=>token.name==="elevation/5")?.value).toBe(12);expect(profile.motionCurves?.standard).toEqual([.2,0,0,1]);expect(tokens.map(token=>token.name)).not.toEqual(ALMA_FOUNDATION_TOKEN_IDS);});
  it("generates spacing-like linear scales with warnings", () => {
    const result = generateLinearScale({
      naming: { prefix: "space", suffix: "" },
      startAt: 0,
      endAt: 64,
      step: 6,
      rounding: "floor",
    });

    expect(result.tokens.map((token) => token.value)).toEqual([
      0, 6, 12, 18, 24, 30, 36, 42, 48, 54, 60,
    ]);
    expect(result.warnings.some((warning) => warning.code === "linear-end-not-reached")).toBe(true);
  });

  it("rounds deterministically", () => {
    expect(roundFoundationValue(3.75, 0.5)).toBe(4);
    expect(roundFoundationValue(3.75, "floor")).toBe(3);
    expect(roundFoundationValue(3.25, "ceil")).toBe(4);
  });

  it("generates unique exponential values and duplicate warnings", () => {
    const result = generateExponentialScale({
      naming: { prefix: "space", suffix: "" },
      base: 4,
      multiplier: 1.01,
      count: 3,
      rounding: 4,
      includeBase: true,
    });

    expect(result.tokens.map((token) => token.value)).toEqual([4]);
    expect(result.warnings.some((warning) => warning.code === "duplicate-rounded-values")).toBe(true);
  });

  it("generates power values", () => {
    const result = generatePowerScale({
      naming: { prefix: "stroke", suffix: "" },
      base: 2,
      count: 4,
      rounding: 0.5,
    });

    expect(result.tokens.map((token) => token.value)).toEqual([1, 2, 4, 8]);
  });

  it("generates elevation objects", () => {
    const result = generateElevation({
      naming: { prefix: "elevation", suffix: "" },
      intensity: "soft",
      count: 2,
    });

    expect(result.tokens).toHaveLength(2);
    expect(result.tokens[0]?.value).toMatchObject({ x: 0, spread: 0 });
  });

  it("uses elevation intensity as a shadow size multiplier", () => {
    const result = generateElevation({
      naming: { prefix: "elevation", suffix: "" },
      intensity: 0,
      count: 2,
    });

    expect(result.tokens.map((token) => token.value)).toEqual([
      { x: 0, y: 0, blur: 0, spread: 0, opacity: 0.112 },
      { x: 0, y: 0, blur: 0, spread: 0, opacity: 0.124 },
    ]);
  });

  it("keeps breakpoint presets in core", () => {
    expect(breakpointPresets["desktop-web"].values).toEqual([
      320, 640, 768, 1024, 1280, 1536,
    ]);
    expect(breakpointPresets.web.values).toEqual([
      480, 768, 1024, 1280, 1536,
    ]);
    expect(breakpointPresets.watch.values).toEqual([320, 360, 400, 454]);

    const result = generateBreakpoint({
      naming: { prefix: "bp", suffix: "" },
      values: breakpointPresets.mobile.values,
    });

    expect(result.tokens[2]).toEqual({ name: "bp-3", value: 390 });
  });

  it("validates containers centrally", () => {
    const result = generateContainer({
      naming: { prefix: "container", suffix: "" },
      items: [{ value: 400, reference: 320 }],
    });

    expect(result.tokens).toEqual([]);
    expect(result.warnings[0]).toMatchObject({
      code: "container-exceeds-reference",
      severity: "error",
    });
  });

  it("generates names centrally", () => {
    expect(generateTokenName({ prefix: "space", index: 3, suffix: "px" })).toBe("space-3-px");
    expect(generateTokenName({ prefix: "space", index: 3, suffix: "" })).toBe("space-3");
    expect(generateTokenName({ prefix: "space", index: 3, suffix: "none" })).toBe("space-3-none");
    expect(generateTokenName({
      prefix: "space",
      index: 3,
      strategy: "semantic",
      label: "md",
      suffix: "",
    })).toBe("space-md");
  });

  it("generates semantic scale names from a production md base", () => {
    const result = generateLinearScale({
      naming: {
        prefix: "space",
        suffix: "",
        strategy: "semantic",
        semanticBase: 16,
      },
      startAt: 0,
      endAt: 24,
      step: 4,
      rounding: "floor",
    });

    expect(result.tokens).toEqual([
      { name: "space-3xs", value: 0 },
      { name: "space-2xs", value: 4 },
      { name: "space-xs", value: 8 },
      { name: "space-sm", value: 12 },
      { name: "space-md", value: 16 },
      { name: "space-lg", value: 20 },
      { name: "space-xl", value: 24 },
    ]);
  });

  it("generates semantic names for breakpoints, containers, and elevations", () => {
    const breakpointTokens = generateBreakpoint({
      naming: {
        prefix: "bp",
        suffix: "",
        strategy: "semantic",
        semanticBase: 1024,
      },
      values: breakpointPresets["desktop-web"].values,
    }).tokens;

    expect(breakpointTokens[3]).toEqual({ name: "bp-md", value: 1024 });

    const containerTokens = generateContainer({
      naming: {
        prefix: "container",
        suffix: "",
        strategy: "semantic",
        semanticBase: 960,
      },
      items: defaultContainerItems,
    }).tokens;

    expect(containerTokens[6]).toEqual({
      name: "container-md",
      value: null,
      meta: { reference: 1024, figmaValue: 960, property: "max-width" },
    });
    expect(containerTokens[7]).toEqual({
      name: "container-padding-inline-md",
      value: 32,
      meta: { reference: 1024, container: 960, property: "padding-inline" },
    });

    const elevationTokens = generateElevation({
      naming: {
        prefix: "elevation",
        suffix: "",
        strategy: "semantic",
        semanticBase: 3,
      },
      intensity: "soft",
      count: 4,
    }).tokens;

    expect(elevationTokens[2]?.name).toBe("elevation-md");
  });

  it("generates zIndex and default containers", () => {
    expect(generateZIndex({
      naming: { prefix: "z", suffix: "" },
      step: 10,
      count: 3,
    }).tokens).toEqual([
      { name: "z-0", value: 0 },
      { name: "z-1", value: 10 },
      { name: "z-2", value: 20 },
    ]);

    const containerTokens = generateContainer({
      naming: { prefix: "container", suffix: "" },
      items: defaultContainerItems,
    }).tokens;

    expect(containerTokens[containerTokens.length - 2]).toEqual({
      name: "container-6",
      value: 1320,
      meta: { reference: 1536, figmaValue: 1320, property: "max-width" },
    });
    expect(containerTokens[containerTokens.length - 1]).toEqual({
      name: "container-padding-inline-6",
      value: 108,
      meta: { reference: 1536, container: 1320, property: "padding-inline" },
    });
  });
});

it("bounds untrusted scale counts and rejects ranges that cannot advance", () => {
  const naming = { prefix: "size", suffix: "" };
  expect(generateLinearScale({ naming, step: 1, count: 1e12 }).tokens).toEqual([]);
  expect(generateLinearScale({ naming, step: Number.MIN_VALUE, startAt: 1, endAt: 2 }).tokens).toEqual([]);
  expect(generateExponentialScale({ naming, base: 2, multiplier: 2, count: 1e12, includeBase: true }).tokens).toEqual([]);
  expect(generatePowerScale({ naming, base: 2, count: 1e12 }).tokens).toEqual([]);
  expect(generateZIndex({ naming, step: 1, count: 1e12 }).tokens).toEqual([]);
  expect(generateElevation({ naming, count: 1e12, intensity: "medium" }).tokens).toEqual([]);
});

it("generates elevation values that can be serialized without a cyclic reference", () => {
  const result = generateElevation({ naming: { prefix: "elevation", suffix: "" }, count: 3, intensity: "medium" });
  expect(() => JSON.stringify(result)).not.toThrow();
  expect(result.tokens).toHaveLength(3);
});
