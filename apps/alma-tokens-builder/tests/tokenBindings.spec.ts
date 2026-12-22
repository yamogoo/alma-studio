import { describe, expect, it } from 'vitest';
import { applyAxisReference } from '../src/theme/editor/axisRelink';
import { importTokenDocument, exportTokenDocument } from '../src/theme/editor/tokenIo';
import { defaultConfig } from '../src/theme/editor/domain';
import { normalizeEditorConfig } from '../src/theme/editor/normalizeConfig';
import { geometryCalibration, writeGeometryReference } from '../src/theme/editor/geometryAuthoring';
import { referenceProblem, type InspectedToken } from '../src/theme/editor/tokenAuthoring';
import { setRecipeToken } from '../src/theme/editor/workbench/recipeMatrix';
import { recipeTokenProblem } from '../src/theme/editor/recipeStyles';
import { validateTokenBindings } from '../src/theme/editor/tokenBindings';

const matrix = { id: 'Button', appearance: 'light', size: 'md' };
const radius = { slot: 'root', property: 'borderRadius' };
const control = 'component/default/archetypes/control/size/md/';
const button = 'component/default/control/button/size/md/';

describe('semantic token bindings', () => {
  it.each([
    ['borderRadius', 'radius/3', 'sizing/3'],
    ['borderRadius', control + 'radius', control + 'gap'],
    ['borderRadius', 'theme/default/composed/card/radius', 'spacing/3'],
    ['height', 'sizing/3', 'radius/3'],
    ['paddingInline', 'spacing/2', 'strokeWidth/2'],
    ['gap', 'component/default/archetypes/view/gap/size/lg', 'opacity/50'],
    ['outlineWidth', 'strokeWidth/2', 'spacing/2'],
    ['outlineOffset', 'spacing/2', 'radius/2'],
    ['backdropBlur', 'effect/background/panel/blur', 'sizing/3'],
    ['color', 'theme/default/archetypes/text/primary/foreground', 'theme/default/composed/control/height'],
  ])('checks %s against %s and rejects %s', (key, valid, invalid) => {
    expect(recipeTokenProblem(key, valid)).toBeUndefined();
    expect(recipeTokenProblem(key, invalid)).toBeTruthy();
  });

  it('rejects a replacement before changing a working Button override', () => {
    const config = normalizeEditorConfig(defaultConfig());
    setRecipeToken(config, matrix, {}, radius, 'radius/full');
    const previous = structuredClone(config.components.recipeOverrides);
    for (const token of ['size-3', 'sizing/3', 'spacing/3', button + 'height']) {
      expect(() => setRecipeToken(config, matrix, {}, { ...radius, override: 0 }, token)).toThrow(/radius/);
      expect(config.components.recipeOverrides).toEqual(previous);
    }
    setRecipeToken(config, matrix, {}, { ...radius, override: 0 }, 6);
    expect(() => validateTokenBindings(config)).not.toThrow();
  });

  it('rejects imported overrides, including hidden appearance and density variants', () => {
    const config = normalizeEditorConfig(defaultConfig());
    setRecipeToken(config, { ...matrix, appearance: 'dark' }, {}, radius, 'radius/3');
    config.components.recipeOverrides!.appearances.dark.Button[0].set.root.borderRadius = { token: 'sizing/3' };
    expect(() => normalizeEditorConfig(config)).toThrow(/Button.root.borderRadius.*sizing\/3/);
    expect(() => importTokenDocument(JSON.stringify({ config }))).toThrow(/Button.root.borderRadius/);
    expect(() => exportTokenDocument(config)).toThrow(/Button.root.borderRadius/);
    delete config.components.recipeOverrides;
    config.axes!.density.compact.control.md.radius = 'sizing/3';
    expect(() => normalizeEditorConfig(config)).toThrow(/compact.*radius.*sizing\/3/);
  });

  it('checks both calibration and direct overrides before mutating the project', () => {
    const config = normalizeEditorConfig(defaultConfig());
    const id = control + 'radius';
    const cell = geometryCalibration(config, id, 'default')!;
    cell.set('radius/2');
    expect(() => cell.set('sizing/3')).toThrow(/radius/);
    expect(config.axes!.density.default.control.md.radius).toBe('radius/2');
    const record = { id: button + 'radius', reference: id };
    config.components.overrides.push(record);
    expect(() => writeGeometryReference(config, record, 'comfortable', 'sizing/3')).toThrow(/radius/);
    expect(record).not.toHaveProperty('density');
    config.composition!.mappings.panel = { geometry: { radius: 'sizing/3' } };
    expect(() => validateTokenBindings(config)).toThrow(/panel\/radius/);
  });

  it('checks the entire relink plan before changing any axis', () => {
    const config = normalizeEditorConfig(defaultConfig());
    const previous = structuredClone(config.components.overrides);
    const changes = ['height', 'radius'].map(property => ({
      target: button + property, source: control + 'height',
      references: { reference: control + 'height' }, current: {},
    }));
    expect(() => applyAxisReference(config, { changes, unmatched: [], preserved: [], unchanged: [] })).toThrow(/radius/);
    expect(config.components.overrides).toEqual(previous);
  });

  it('follows intermediate aliases even when every token is a dimension', () => {
    const target = button + 'radius';
    const alias = control + 'radius';
    const index = new Map<string, InspectedToken>();
    for (const path of [target, alias, 'sizing/3', 'radius/3']) index.set(path, { path, type: 'dimension' });
    index.get(alias)!.references = { reference: 'radius/3', compact: 'sizing/3' };
    expect(referenceProblem(index, target, alias, 'default')).toBeUndefined();
    expect(referenceProblem(index, target, alias, 'compact')).toMatch(/radius.*sizing\/3/);
  });
});
