// Sampled Foundation palette alpha curve, in 8-bit sRGB alpha units.
// Interpolate only for authored stops between the original knots.
const knots = [[0, 0], [25, 5], [50, 6], [75, 7], [100, 7], [125, 8], [150, 9], [175, 9], [200, 10], [225, 11], [250, 12], [275, 12], [300, 14], [325, 16], [350, 18], [375, 19], [400, 21], [425, 23], [450, 25], [475, 28], [500, 32], [525, 35], [550, 39], [575, 43], [600, 47], [625, 50], [650, 57], [675, 65], [700, 72], [725, 81], [750, 92], [775, 103], [800, 114], [825, 128], [850, 143], [875, 158], [900, 172], [925, 187], [950, 202], [975, 217], [1000, 255]] as const;
export function foundationAlpha(step: number): number {
  if (step === 0) return 0;
  const i = knots.findIndex(([x]) => x >= step);
  const [left, a] = knots[i - 1]!;
  const [right, b] = knots[i]!;
  return Math.round(a + (step - left) / (right - left) * (b - a));
}
