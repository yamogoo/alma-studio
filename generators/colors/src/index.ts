export * from './engine.js';
export * from './stops.js';
export { rgb as hexToRgb, generatedColorAtStep as colorAtStep } from './engine.js';
export type { ColorConfig, SourceColor, ColorToken, ColorRoleToken, AlphaColorToken, AlphaAlias, ScaleProfile } from '../../types.js';
import type { ColorConfig } from '../../types.js';

export function createColorConfig(overrides: Partial<ColorConfig> = {}): ColorConfig {
  return structuredClone({ profile: 'oklch', sources: [{ id: 'primary', name: 'Primary', hex: '#6750A4', role: 'action', scale: 'standard' }], ...overrides });
}
