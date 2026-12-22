import { expect, it } from 'vitest';
import { evaluateContrast, resolveSemanticForegrounds, type ContrastGraph } from '../src/theme/editor/contrast';
import { applySystemPreset, defaultConfig } from '../src/theme/editor/domain';
import { generateTokenDocument } from '../src/theme/editor/tokenIo';
import { normalizeEditorConfig } from '../src/theme/editor/store';
import { generateConcreteTheme } from '../src/theme/editor/tokenArchitecture';
import { appearanceIsOverridden, resetAppearanceReference, writeAppearanceReference } from '../src/theme/editor/tokenAuthoringMutations';
import { SURFACE_MODEL_ROOT } from '../src/theme/semanticPath';

const surface = `${SURFACE_MODEL_ROOT}/intent/danger/treatment/solid/prominence/low/state/default`;
const foreground = `${surface}/foreground`;
const graph: ContrastGraph = {
  theme: [
    { id: `${surface}/background`, label: 'Background', light: 'danger/500', dark: 'danger/500' },
    { id: foreground, label: 'Foreground', light: 'danger/200', dark: 'danger/200', lightOrigin: 'user', darkOrigin: 'auto' },
  ],
  colors: [
    { id: '200', name: 'danger/200', hex: '#ffb5b0', step: 200 },
    { id: '500', name: 'danger/500', hex: '#e5484d', step: 500 },
    { id: '900', name: 'danger/900', hex: '#390206', step: 900 },
  ],
  foundations: [],
  opacity: [],
};

it('preserves an authored foreground while correcting the generated mode', () => {
  const theme = resolveSemanticForegrounds(graph, { strict: true, automatic: false });

  expect(theme.find(token => token.id === foreground)).toMatchObject({
    light: 'danger/200',
    lightOrigin: 'user',
    dark: 'danger/900',
    darkA11yAdjusted: true,
  });
  expect(evaluateContrast({ ...graph, theme })).toEqual([
    expect.objectContaining({ foreground, mode: 'light', status: 'fail', ratio: expect.closeTo(2.327, 3) }),
    expect.objectContaining({ foreground, mode: 'dark', status: 'pass', ratio: expect.closeTo(4.527, 3) }),
  ]);
});

it('edits and resets the effective Surface override when old and canonical paths coexist', () => {
  const draft = defaultConfig();
  draft.components.enabled = [];
  draft.themes.componentOverrides = [
    { id: `${SURFACE_MODEL_ROOT}/danger/solid/low/foreground/default`, label: 'Old reference', light: 'danger/200', dark: 'danger/200' },
    { id: foreground, label: 'Current reference', light: 'danger/900', dark: 'danger/900' },
  ];
  const config = normalizeEditorConfig(draft);
  const effectiveForeground = () => {
    const theme = generateConcreteTheme(config, graph.theme, graph.colors);
    return resolveSemanticForegrounds({ ...graph, theme }, { strict: true }).find(token => token.id === foreground)!;
  };

  expect(effectiveForeground()).toMatchObject({ light: 'danger/900', lightOrigin: 'user' });
  writeAppearanceReference(config, effectiveForeground(), 'light', 'danger/200');
  expect(effectiveForeground()).toMatchObject({ light: 'danger/200', dark: 'danger/900', lightOrigin: 'user' });
  expect(appearanceIsOverridden(config, foreground, 'light')).toBe(true);

  resetAppearanceReference(config, foreground, 'light');
  expect(config.themes.componentOverrides?.every(override => override.lightOrigin === 'auto')).toBe(true);
  expect(appearanceIsOverridden(config, foreground, 'light')).toBe(false);
  expect(effectiveForeground().dark).toBe('danger/900');
});

it('uses the selected WCAG level for text, large text and non-text relationships', () => {
  const background = `${surface}/background`;
  const levelGraph: ContrastGraph = {
    ...graph,
    theme: [
      { id: background, label: 'Background', light: 'neutral/900', dark: 'neutral/900' },
      { id: foreground, label: 'Foreground', light: 'neutral/300', dark: 'neutral/300', lightOrigin: 'user', darkOrigin: 'auto' },
    ],
    colors: [
      { id: '900', name: 'neutral/900', hex: '#333333', step: 900 },
      { id: '300', name: 'neutral/300', hex: '#aaaaaa', step: 300 },
      { id: '0', name: 'neutral/0', hex: '#ffffff', step: 0 },
    ],
  };
  const relationships = {
    pairs: [
      { id: 'large', foreground, background, kind: 'largeText' as const },
      { id: 'icon', foreground, background, kind: 'nonText' as const },
      { id: 'inactive', foreground, background, kind: 'text' as const, inactive: true },
    ],
    backdrops: {},
  };
  const aa = evaluateContrast(levelGraph, relationships, 'AA');
  const aaa = evaluateContrast(levelGraph, relationships, 'AAA');
  expect(aa.find(result => result.kind === 'text' && !result.inactive)).toMatchObject({ minimum: 4.5, status: 'pass' });
  expect(aaa.find(result => result.kind === 'text' && !result.inactive)).toMatchObject({ minimum: 7, status: 'fail' });
  expect(aaa.find(result => result.id === 'large')).toMatchObject({ minimum: 4.5, status: 'pass' });
  expect(aaa.find(result => result.id === 'icon')).toMatchObject({ minimum: 3, status: 'pass' });
  expect(aaa.find(result => result.id === 'inactive')).toMatchObject({ minimum: 7, status: 'exempt', ratio: null });
  expect(resolveSemanticForegrounds(levelGraph, { strict: 'AA', contrast: relationships }).find(token => token.id === foreground)?.dark).toBe('neutral/300');
  const corrected = resolveSemanticForegrounds(levelGraph, { strict: 'AAA', contrast: relationships });
  expect(corrected.find(token => token.id === foreground)).toMatchObject({ light: 'neutral/300', lightOrigin: 'user', dark: 'neutral/0', darkA11yAdjusted: true });
  expect(evaluateContrast({ ...levelGraph, theme: corrected }, relationships, 'AAA').find(result => result.kind === 'text' && result.mode === 'dark' && !result.inactive)).toMatchObject({ status: 'pass', minimum: 7 });
});

it('reports an impossible AAA contrast without replacing the authored background', () => {
  const theme = resolveSemanticForegrounds(graph, { strict: 'AAA', automatic: false });
  expect(theme.find(token => token.id === `${surface}/background`)).toMatchObject({ light: 'danger/500', dark: 'danger/500' });
  expect(evaluateContrast({ ...graph, theme }, undefined, 'AAA').every(check => check.minimum === 7 && check.status === 'fail')).toBe(true);
});

 it('exports the selected AAA policy and evaluates the exported token graph with AAA thresholds', () => {
  const draft=defaultConfig();
  applySystemPreset(draft,'alma-default');
  const config=normalizeEditorConfig(draft);
  config.themes.strictContrast='AAA';
  const document=generateTokenDocument(config);
  expect(document.config.themes.strictContrast).toBe('AAA');
  expect(document.config.schemaVersion).toBe(49);
  expect(document.contrast.some(result=>result.kind==='text'&&result.status==='pass')).toBe(true);
  expect(document.contrast.filter(result=>result.kind==='text').every(result=>result.minimum===7)).toBe(true);
 }, 30000);

it('composites the entire Surface over its backdrop after painting its text', () => {
  const model: ContrastGraph = {
    theme: [
      { id: surface+'/background', label:'Fill', light:'#000000', dark:'#000000' },
      { id: foreground, label:'Text', light:'#ffffff', dark:'#ffffff' },
      { id:'theme/default/archetypes/page/background', label:'Page', light:'#ffffff', dark:'#000000' },
    ],
    colors: [],
    foundations: [{name:'opacity/40',kind:'opacity',value:.4},{name:'opacity/0',kind:'opacity',value:0}],
    opacity: [{id:'opacity/surface/treatment/solid/state/default/root',reference:'opacity/40'}],
  };
  const [light,dark]=evaluateContrast(model);
  expect(light.ratio).toBeCloseTo(2.849, 3);
  expect(dark.ratio).toBeCloseTo(3.657, 3);
  model.opacity[0].reference='opacity/0';
  expect(evaluateContrast(model).map(check=>check.ratio)).toEqual([1,1]);
});
