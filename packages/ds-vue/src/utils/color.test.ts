import assert from "node:assert/strict";
import { test } from "vitest";

import {
  clamp,
  createWheelGeometry,
  hexToRgb,
  hlsToRgb,
  normalizeHex,
  rgbToHex,
  rgbToHls,
} from "./color";

test("normalizeHex supports 3 and 6 digit values", () => {
  assert.equal(normalizeHex("#abc"), "#aabbcc");
  assert.equal(normalizeHex("A1B2C3"), "#a1b2c3");
  assert.equal(normalizeHex("zzzzzz"), null);
});

test("rgbToHex/hexToRgb roundtrip", () => {
  const hex = rgbToHex({ r: 71, g: 255, b: 103 });
  assert.equal(hex, "#47ff67");
  assert.deepEqual(hexToRgb(hex), { r: 71, g: 255, b: 103 });
});

test("rgbToHls and hlsToRgb stay stable for primary colors", () => {
  const redHls = rgbToHls({ r: 255, g: 0, b: 0 });
  const red = hlsToRgb(redHls);
  assert.equal(red.r, 255);
  assert.equal(red.g, 0);
  assert.equal(red.b, 0);

  const blueHls = rgbToHls({ r: 0, g: 0, b: 255 });
  const blue = hlsToRgb(blueHls);
  assert.equal(blue.r, 0);
  assert.equal(blue.g, 0);
  assert.equal(blue.b, 255);
});

test("clamp keeps values in range", () => {
  assert.equal(clamp(10, 0, 5), 5);
  assert.equal(clamp(-2, 0, 5), 0);
  assert.equal(clamp(3, 0, 5), 3);
});

test("color wheel radii stay valid at hidden and very small sizes", () => {
  for (const size of [0, 1, 16, 28, 240]) {
    const wheel = createWheelGeometry(size);
    assert.ok(wheel.innerRadius >= 0);
    assert.ok(wheel.innerRadius <= wheel.outerRadius);
    assert.ok(wheel.triangleRadius >= 0);
  }
});
