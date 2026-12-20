export * from './core/index.js';
export { generateFoundations } from './engine.js';
export type { FoundationConfig as FoundationSystemConfig, FoundationToken as FoundationSystemToken, FoundationProfileId } from '../../types.js';
import type { FoundationConfig } from '../../types.js';

export function createFoundationSystemConfig(overrides: Partial<FoundationConfig> = {}): FoundationConfig {
  return structuredClone({ profile: 'web', density: 'comfortable', spacingBase: 1, sizingBase: 1, radiusBase: 8, strokeBase: 2, elevation: 'medium', alphaSteps: [0, 4, 8, 12, 16, 24, 32, 38, 48, 64, 80, 100], ...overrides });
}
