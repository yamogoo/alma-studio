import { afterEach, expect, it, vi } from 'vitest';
import { defaultConfig } from '../src/theme/editor/domain';
import { buildTheme } from '../src/theme/editor/engine/theme';
import { normalizeEditorConfig } from '../src/theme/editor/normalizeConfig';
import { resolveSpecimen } from '../src/theme/editor/workbench/resolveSpecimen';
import { changeVariant, componentSpecification, readWorkbenchPreferences, validateVariant } from '../src/theme/editor/workbench/specifications';

const input = componentSpecification('input');
afterEach(() => vi.unstubAllGlobals());

it('offers the same radius choices as Button without changing the selected Input variant', () => {
  const axis = input.axes.find(axis => axis.id === 'RadiusStrategy');
  expect(axis).toEqual(componentSpecification('button').axes.find(axis => axis.id === 'RadiusStrategy'));
  expect(axis?.values).toEqual(['system', 'full', 'harmonic']);
  expect(input.defaults.RadiusStrategy).toBe('system');
  for (const { selection } of input.variants) {
    for (const value of axis!.values) {
      const next = changeVariant(input, selection, 'RadiusStrategy', value);
      expect(next).toEqual({ selection: { ...selection, RadiusStrategy: value }, adjusted: [] });
      expect(validateVariant(input, next.selection)).toBe('supported');
    }
  }
});

it('preserves older Input preferences and restores explicit radius choices', () => {
  const stored = { ...input.defaults, Size: 'lg', Variant: 'plain' };
  delete stored.RadiusStrategy;
  vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ variants: { input: stored } }) });
  expect(readWorkbenchPreferences().variants.input).toEqual({ ...stored, RadiusStrategy: 'system' });
  stored.RadiusStrategy = 'harmonic';
  expect(readWorkbenchPreferences().variants.input).toEqual(stored);
});

it('links the system geometry to the original node and uses only the active radius token', () => {
  const config = normalizeEditorConfig(defaultConfig());
  const { generated } = buildTheme(config, 'light');
  const resolve = (strategy: 'system' | 'full' | 'harmonic') => resolveSpecimen(
    'input', { ...input.defaults, RadiusStrategy: strategy }, generated, config,
    { mode: 'light', density: 'default', product: 'default' },
  );
  const system = resolve('system'), full = resolve('full'), harmonic = resolve('harmonic');
  const radius = (specimen: typeof system) => specimen.dependencies
    .filter(dep => dep.slot === 'root' && dep.property === 'borderRadius').map(dep => dep.path);
  for (const specimen of [system, full, harmonic]) expect(specimen.errors).toEqual([]);
  expect(system.figmaVariant).toBeDefined();
  expect(full.figmaVariant).toBeUndefined();
  expect(harmonic.figmaVariant).toBeUndefined();
  expect(radius(system)).toEqual([expect.stringMatching(/\/size\/md\/radius$/)]);
  expect(radius(full)).toEqual(['radius/full']);
  expect(radius(harmonic)).toEqual(radius(system));
});
