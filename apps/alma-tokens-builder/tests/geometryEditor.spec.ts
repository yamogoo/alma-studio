import {describe, expect, it} from 'vitest';
import {VIEW_SIZES, viewTokens} from '../src/theme/editor/composition';
import {defaultConfig, defaultThemeDimensions, generateFoundations, generateThemeContract, validateSemanticDimensions} from '../src/theme/editor/domain';
import {geometryCalibration, resetGeometryReference, writeGeometryReference} from '../src/theme/editor/geometryAuthoring';
import {normalizeEditorConfig} from '../src/theme/editor/store';
import {generateComponentContracts, resolveGeometryToken} from '../src/theme/editor/tokenArchitecture';
import {geometryMatrix} from '../src/theme/editor/tokenMatrix';

describe('geometry editor', () => {
  it('adds editable 136px minimum widths to existing Control sizes without changing Item', () => {
    const config = normalizeEditorConfig(defaultConfig());
    const sizes = ['sm', 'md', 'lg', 'xl'] as const;
    for (const dimensions of [config.components.dimensions, ...Object.values(config.axes!.density)]) {
      for (const size of sizes) Reflect.deleteProperty(dimensions.control[size], 'minWidth');
    }
    const restored = normalizeEditorConfig(config);
    const foundations = generateFoundations(restored.foundations);
    const tokens = generateComponentContracts(restored, generateThemeContract(restored));
    const row = geometryMatrix(tokens.filter(t => t.id.includes('/archetypes/control/')), 'control')
      .rows.find(row => row.property === 'minWidth')!;
    expect(Object.keys(row.cells)).toEqual(sizes);
    expect(restored.components.dimensions.item.md).not.toHaveProperty('minWidth');
    for (const size of sizes) {
      for (const density of ['compact', 'default', 'comfortable'] as const) {
        expect(resolveGeometryToken(tokens, foundations, row.cells[size].id, density)).toBe(136);
      }
    }
    writeGeometryReference(restored, row.cells.md, 'compact', 'sizing/5');
    const edited = normalizeEditorConfig(restored);
    expect(edited.axes!.density.compact.control.md.minWidth).toBe('sizing/5');
    expect(edited.axes!.density.default.control.md.minWidth).toBe('sizing/wide');
    resetGeometryReference(edited, row.cells.md.id, 'compact', 'sizing/wide');
    expect(edited.axes!.density.compact.control.md.minWidth).toBe('sizing/wide');
  });

  it('keeps Material geometry aliases complete with Control minimum widths', () => {
    const config = defaultConfig();
    config.foundations.profile = 'android-material3';
    config.components.dimensions = defaultThemeDimensions('android-material3');
    const foundations = generateFoundations(config.foundations);
    const geometry = generateThemeContract(config).filter(t => t.id.startsWith('component/default/archetypes/'));
    expect(geometry).toHaveLength(93);
    expect(validateSemanticDimensions(config, foundations).map(issue => issue.id))
      .not.toContain('android-material3-semantic-completeness');
  });

  it('restores desktop control spacing without replacing a custom density', () => {
    const config = normalizeEditorConfig(defaultConfig());
    const baseline = defaultThemeDimensions('desktop').control;
    expect([baseline.sm, baseline.md, baseline.lg].map(tier => tier.paddingInline))
      .toEqual(['spacing/6', 'spacing/7', 'spacing/8']);
    const desktop = config.axes!.density.default.control;
    for (const [index, size] of (['sm', 'md', 'lg'] as const).entries()) {
      desktop[size].paddingInline = ('spacing/' + (index + 2)) as typeof desktop.sm.paddingInline;
      desktop[size].gap = ('spacing/' + (index + 1)) as typeof desktop.sm.gap;
    }
    config.axes!.density.compact.control.lg.paddingInline = 'spacing/9';
    const restored = normalizeEditorConfig(config);
    expect(restored.axes!.density.default.control.lg.paddingInline).toBe('spacing/8');
    expect(restored.axes!.density.compact.control.lg.paddingInline).toBe('spacing/9');
    expect(desktop.lg.paddingInline).toBe('spacing/4');
  });

  it('groups View geometry by property and semantic size', () => {
    const tokens = viewTokens(normalizeEditorConfig(defaultConfig()));
    const matrix = geometryMatrix(tokens, 'view');
    expect(matrix.sizes).toEqual([...VIEW_SIZES]);
    expect(matrix.rows.map(row => row.property)).toEqual(['inset', 'gap']);
    for (const row of matrix.rows) {
      expect(row.conflicts).toEqual([]);
      expect(Object.keys(row.cells)).toEqual([...VIEW_SIZES]);
      expect(row.cells.lg.id).toBe(`component/default/archetypes/view/${row.property}/size/lg`);
    }
  });

  it('edits and resets the shared View calibration through any density', () => {
    const config = normalizeEditorConfig(defaultConfig());
    const token = viewTokens(config).find(token => token.id === 'component/default/archetypes/view/inset/size/lg')!;
    const baseline = geometryCalibration(config, token.id, 'default')!.reference;
    const alternative = baseline === 'spacing/1' ? 'spacing/2' : 'spacing/1';
    writeGeometryReference(config, token, 'compact', alternative);
    for (const density of ['default', 'compact', 'comfortable'] as const) {
      expect(geometryCalibration(config, token.id, density)?.reference).toBe(alternative);
    }
    expect(viewTokens(config).find(item => item.id === token.id)?.reference).toBe(alternative);
    resetGeometryReference(config, token.id, 'comfortable', baseline);
    expect(viewTokens(config).find(item => item.id === token.id)?.reference).toBe(baseline);
  });

  it('edits a density-specific Control property independently of other densities', () => {
    const config = normalizeEditorConfig(defaultConfig());
    const token = generateComponentContracts(config, generateThemeContract(config))
      .find(token => token.id === 'component/default/archetypes/control/size/md/height')!;
    const baseline = geometryCalibration(config, token.id, 'compact')!.reference;
    const defaultReference = geometryCalibration(config, token.id, 'default')!.reference;
    const comfortableReference = geometryCalibration(config, token.id, 'comfortable')!.reference;
    const alternative = baseline === 'sizing/5' ? 'sizing/6' : 'sizing/5';
    writeGeometryReference(config, token, 'compact', alternative);
    expect(geometryCalibration(config, token.id, 'compact')?.reference).toBe(alternative);
    expect(geometryCalibration(config, token.id, 'default')?.reference).toBe(defaultReference);
    expect(geometryCalibration(config, token.id, 'comfortable')?.reference).toBe(comfortableReference);
    resetGeometryReference(config, token.id, 'compact', baseline);
    expect(geometryCalibration(config, token.id, 'compact')?.reference).toBe(baseline);
  });
});
