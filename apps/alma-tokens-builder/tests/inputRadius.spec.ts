import { afterEach, expect, it, vi } from 'vitest';
import { defaultConfig } from '../src/theme/editor/domain';
import { buildTheme } from '../src/theme/editor/engine/theme';
import { normalizeEditorConfig } from '../src/theme/editor/normalizeConfig';
import { setRecipeToken } from '../src/theme/editor/workbench/recipeMatrix';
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
  delete stored.Intent;
  delete stored.Prominence;
  vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ variants: { input: stored } }) });
  expect(readWorkbenchPreferences().variants.input).toEqual({ ...stored, Intent: 'plain', Prominence: 'low', RadiusStrategy: 'system' });
  stored.RadiusStrategy = 'harmonic';
  expect(readWorkbenchPreferences().variants.input).toEqual({ ...stored, Intent: 'plain', Prominence: 'low' });
});

it('resolves Input intent, treatment and prominence independently of validation', () => {
  const config = normalizeEditorConfig(defaultConfig());
  const { generated } = buildTheme(config, 'light');
  const variant = { ...input.defaults, Intent: 'accent', Treatment: 'subtle', Prominence: 'high' };
  const background = (Variant: string) => resolveSpecimen('input', { ...variant, Variant }, generated, config,
    { mode: 'light', density: 'default', product: 'default' }).recipeColor!.rows[0].cells[0].token;
  expect(background('primary')).toContain('/intent/accent/treatment/subtle/prominence/high/');
  expect(background('error-outline')).toContain('/intent/danger/treatment/subtle/prominence/high/');
  expect(changeVariant(input, variant, 'Variant', 'plain').selection).toEqual({ ...variant, Variant: 'plain' });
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
  expect(radius(system)).toEqual(['radius/2']);
  expect(radius(full)).toEqual(['radius/full']);
  expect(radius(harmonic)).toEqual(radius(system));
});

it('reads Input geometry from recipe size, density and slot rules and keeps local edits independent of color', () => {
  const config = normalizeEditorConfig(defaultConfig());
  const { generated } = buildTheme(config, 'light');
  const resolve = (Size: string, density: 'default' | 'compact' = 'default') => resolveSpecimen(
    'input', { ...input.defaults, Size }, generated, config, { mode: 'light', density, product: 'default' },
  );
  const original = resolve('md');
  const matrix = original.recipeGeometry!;
  const padding = matrix.cells.find(cell => cell.property === 'paddingBlock')!;
  expect(padding.path).toBe('spacing/4');
  expect(matrix.cells.find(cell => cell.slot === 'input' && cell.property === 'paddingInlineStart')?.path).toBe('spacing/6');
  const compact = resolve('md', 'compact').recipeGeometry!;
  const radius = compact.cells.find(cell => cell.property === 'borderRadius')!;
  const prim = (path: string) => generated.foundations.find(item => item.name === path)!.value;
  expect(radius.value).toBe((prim('radius/1') + prim('radius/2')) / 2);
  expect(resolve('sm').recipeGeometry!.cells.find(cell => cell.property === 'minHeight')?.calculated).toBe(true);
  setRecipeToken(config, matrix, padding.binding.when, padding.binding, 5.5);
  const edited = resolve('md');
  expect(edited.styles.root.paddingBlock).toBe('5.5px');
  expect(edited.recipeColor).toEqual(original.recipeColor);
  expect(resolve('sm').styles.root.paddingBlock).toBe(prim('spacing/4') + 'px');
  const changed = edited.recipeGeometry!.cells.find(cell => cell.property === 'paddingBlock')!;
  setRecipeToken(config, matrix, changed.binding.when, changed.binding);
  expect(resolve('md').recipeGeometry).toEqual(matrix);
});

it('selects Input recipe slots independently and keeps an edit local to its appearance, state and variant', () => {
  const config = normalizeEditorConfig(defaultConfig());
  const { generated } = buildTheme(config, 'light');
  const matrix = (Treatment = 'solid', Variant = 'primary') => resolveSpecimen(
    'input', { ...input.defaults, Treatment, Variant }, generated, config,
    { mode: 'light', density: 'default', product: 'default' },
  ).recipeColor!;
  expect(input.axes.find(axis => axis.id === 'Treatment')?.values).toEqual(['solid', 'subtle', 'transparent']);
  const original = matrix();
  const row = original.rows.find(row => row.when.state === 'default')!;
  const placeholder = row.cells.find(cell => cell.slot === 'placeholder')!;
  const reference = 'theme/default/models/surface/intent/danger/treatment/solid/prominence/low/state/default/foreground';
  const before = JSON.stringify(config.themes);
  setRecipeToken(config, original, row.when, placeholder, reference);
  const updated = matrix();
  const changed = updated.rows.flatMap(row => row.cells).filter(cell => cell.override !== undefined);
  expect(changed).toEqual([{ ...placeholder, token: reference, override: 0 }]);
  expect(matrix('transparent').rows.flatMap(r => r.cells).some(c => c.override !== undefined)).toBe(false);
  expect(matrix('solid', 'warning-outline').rows[0].cells[0].token).toContain('/warning/');
  expect(config.components.recipeOverrides?.appearances.dark).toBeUndefined();
  expect(JSON.stringify(config.themes)).toBe(before);
  setRecipeToken(config, updated, row.when, changed[0]);
  expect(matrix()).toEqual(original);
  expect(config.components.recipeOverrides).toBeUndefined();
});

it('resolves the focus ring separately from the surface and scopes its geometry by size', () => {
  const config = normalizeEditorConfig(defaultConfig());
  const { generated } = buildTheme(config, 'light');
  for (const id of ['button', 'input'] as const) {
    const resolve = (Size = 'md', state = 'focused') => resolveSpecimen(id,
      { ...componentSpecification(id).defaults, Size }, generated, config,
      { mode: 'light', density: 'default', product: 'default', runtimeState: state });
    const initial = resolve();
    const matrix = initial.recipeColor!;
    const row = matrix.rows.find(row => row.when.state === 'focused')!;
    const ring = row.cells.find(cell => cell.property === 'outlineColor')!;
    expect(ring.token).toBe('theme/default/archetypes/accessibility/focusRing/border');
    const token = 'theme/default/models/surface/intent/danger/treatment/solid/prominence/low/state/default/background';
    setRecipeToken(config, matrix, row.when, ring, token);
    for (const cell of initial.recipeGeometry!.cells.filter(cell => cell.group === 'Focus')) {
      setRecipeToken(config, initial.recipeGeometry!, cell.binding.when, cell.binding, cell.property === 'outlineWidth' ? 4 : 5);
    }
    const edited = resolve();
    expect(edited.errors).toEqual([]);
    expect(edited.styles.root.borderRadius).toBe(initial.styles.root.borderRadius);
    expect(edited.styles.root.borderColor).toBe(initial.styles.root.borderColor);
    expect(edited.styles.root.outline).toBe('4px solid ' + edited.styles.focus.color);
    expect(edited.styles.focus.color).not.toBe(initial.styles.focus.color);
    expect(edited.styles.root.outlineOffset).toBe('5px');
    expect(resolve('sm').styles.focus.color).toBe(edited.styles.focus.color);
    expect(resolve('sm').styles.root.outlineOffset).toBe(initial.styles.root.outlineOffset);
    expect(resolve('md', 'hover').styles.root.outline).toBeUndefined();
  }
});
