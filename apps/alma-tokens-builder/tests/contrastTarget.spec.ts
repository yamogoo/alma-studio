import { expect, it } from 'vitest';
import { SURFACE_MODEL_ROOT } from '../src/theme/semanticPath';
import { evaluateContrast, findSurfaceContrastRepairs, resolveSemanticForegrounds, type ContrastGraph } from '../src/theme/editor/contrast';
import { applySystemPreset, defaultConfig } from '../src/theme/editor/domain';
import { normalizeEditorConfig } from '../src/theme/editor/store';
import { generateTokenDocument, importTokenDocument } from '../src/theme/editor/tokenIo';

const solid = SURFACE_MODEL_ROOT + '/intent/action/treatment/solid/prominence/low/state/default';
const background = solid + '/background';
const foreground = solid + '/foreground';
const graph: ContrastGraph = {
  colors: [
    { id: '0', name: 'neutral/0', step: 0, hex: '#ffffff' },
    { id: '400', name: 'action/400', step: 400, hex: '#aaaaaa' },
    { id: '500', name: 'action/500', step: 500, hex: '#767676' },
    { id: '600', name: 'action/600', step: 600, hex: '#555555' },
    { id: '900', name: 'action/900', step: 900, hex: '#111111' },
  ],
  theme: [
    { id: background, label: 'Fill', light: 'action/400', dark: 'action/400', lightOrigin: 'preset', darkOrigin: 'inherited' },
    { id: foreground, label: 'Text', light: 'neutral/0', dark: 'neutral/0', lightOrigin: 'user', darkOrigin: 'auto' },
  ],
  foundations: [],
  opacity: [],
};

it('repairs only the selected channel, including backgrounds behind authored and automatic text', () => {
  const before = structuredClone(graph);
  for (const strict of ['AA', 'AAA'] as const) {
    const theme = resolveSemanticForegrounds(graph, { strict, strictContrastTarget: 'background' });
    const stop = strict === 'AA' ? 'action/500' : 'action/600';
    expect(theme[0]).toMatchObject({ light: stop, dark: stop, lightA11yAdjusted: true, darkA11yAdjusted: true });
    expect(theme[1]).toMatchObject(graph.theme[1]);
    expect(evaluateContrast({ ...graph, theme }, undefined, strict).every(pair => pair.status === 'pass')).toBe(true);
  }
  const theme = resolveSemanticForegrounds(graph, { strict: 'AA', strictContrastTarget: 'foreground' });
  expect(theme[0]).toMatchObject(graph.theme[0]);
  expect(theme[1]).toMatchObject({ light: 'neutral/0', dark: 'action/900' });
  expect(resolveSemanticForegrounds(graph, { strict: false, strictContrastTarget: 'solid-white' }))
    .toEqual(resolveSemanticForegrounds(graph));
  expect(graph).toEqual(before);
});

it('moves generated states by palette position while keeping manual exceptions on an irregular scale', () => {
  const custom = structuredClone(graph);
  const state = (name: string) => solid.replace('/state/default', '/state/' + name);
  for (const [name, tone] of [['hover', 'action/500'], ['pressed', 'action/600'], ['selected', 'action/500']]) {
    custom.theme.push(
      { ...custom.theme[0], id: state(name) + '/background', light: tone, lightOrigin: name === 'selected' ? 'user' : 'inherited' },
      { ...custom.theme[1], id: state(name) + '/foreground' },
    );
  }
  const theme = resolveSemanticForegrounds(custom, { strict: 'AA', strictContrastTarget: 'background' });
  const fill = (name: string) => theme.find(token => token.id === state(name) + '/background')!.light;
  expect(['default', 'hover', 'pressed', 'selected'].map(fill)).toEqual(['action/500', 'action/600', 'action/900', 'action/500']);
  expect(evaluateContrast({ ...custom, theme }).every(pair => pair.status === 'pass')).toBe(true);
});

it('leaves impossible pairs in validation and never breaks a passing consumer', () => {
  const locked = structuredClone(graph);
  locked.theme[0].lightOrigin = 'user';
  const other = 'theme/default/archetypes/icon/foreground';
  locked.theme.push({ id: other, label: 'Icon', light: 'action/900', dark: 'action/900' });
  const contrast = { pairs: [{ id: 'shared', foreground: other, background, kind: 'text' as const }], backdrops: {} };
  const theme = resolveSemanticForegrounds(locked, { strict: 'AA', strictContrastTarget: 'background', contrast });
  expect(theme[0]).toMatchObject(locked.theme[0]);
  const checks = evaluateContrast({ ...locked, theme }, contrast);
  expect(checks.filter(pair => pair.status === 'fail').map(pair => pair.foreground)).toEqual([foreground, foreground]);
  expect(checks.filter(pair => pair.id === 'shared').every(pair => pair.status === 'pass')).toBe(true);

  const authored = resolveSemanticForegrounds(locked, { strict: 'AA', strictContrastTarget: 'background' });
  expect(authored[0]).toMatchObject({ light: 'action/400', dark: 'action/500' });

  const noForeground = structuredClone(graph);
  noForeground.theme[0].dark = 'action/500';
  const fgOnly = resolveSemanticForegrounds(noForeground, { strict: 'AAA', strictContrastTarget: 'foreground' });
  expect(fgOnly[0].dark).toBe('action/500');
  expect(evaluateContrast({ ...noForeground, theme: fgOnly }, undefined, 'AAA').find(pair => pair.mode === 'dark')?.status).toBe('fail');
});

it('keeps the chosen channel in explicit repair suggestions and respects manual foreground exceptions', () => {
  const manual = structuredClone(graph);
  manual.theme[0].lightOrigin = 'user';
  manual.theme[1].light = 'action/500';
  const theme = resolveSemanticForegrounds(manual, { strict: 'AA', strictContrastTarget: 'solid-white' });
  expect(theme[1]).toMatchObject({ light: 'action/500', dark: 'neutral/0' });
  expect(theme[0]).toMatchObject({ light: 'action/400', dark: 'action/500' });
  const bg = findSurfaceContrastRepairs(graph, undefined, 'AA', 'solid-white');
  expect(bg.map(change => change.id)).toEqual([background, background]);
  const fg = findSurfaceContrastRepairs(graph, undefined, 'AA', 'foreground');
  expect(fg.map(change => change.id)).toEqual([foreground, foreground]);
});

it('uses white on Solid across states and prominences, keeps other treatments on Auto and preserves frost opacity', () => {
  const draft = defaultConfig();
  applySystemPreset(draft, 'alma-default');
  const config = normalizeEditorConfig(draft);
  config.themes.strictContrast = 'AAA';
  const baseline = generateTokenDocument(config);
  config.themes.strictContrastTarget = 'solid-white';
  const doc = generateTokenDocument(config);
  expect(importTokenDocument(JSON.stringify({ config: doc.config })).themes.strictContrastTarget).toBe('solid-white');
  const surfaces = doc.theme.filter(t => t.id.startsWith(SURFACE_MODEL_ROOT + '/'));
  const other = (t: typeof surfaces[number]) => t.id.startsWith(SURFACE_MODEL_ROOT + '/') && !t.id.includes('/treatment/solid/');
  expect(surfaces.filter(other)).toEqual(baseline.theme.filter(other));
  const tokens = new Map(doc.theme.map(t => [t.id, t]));
  const text = surfaces.filter(t => t.id.includes('/treatment/solid/') && t.id.endsWith('/foreground'));
  expect(text.length).toBeGreaterThan(0);
  for (const mode of ['light', 'dark'] as const) {
    for (const token of text) {
      const ref = token[mode].colorRef;
      expect(tokens.get(ref)?.[mode].colorRef ?? ref, token.id).toBe('neutral/0');
    }
  }
  const failures = (document: typeof doc) => document.contrast.filter(pair => pair.status === 'fail' || pair.status === 'unchecked');
  expect(failures(doc)).toEqual(failures(baseline));
  config.axes!.selection.appearance = 'alma-frost-light';
  const frost = generateTokenDocument(config);
  expect(frost.theme.find(t => t.id === foreground)?.light.colorRef).toBe('neutral/0');
  expect(frost.theme.find(t => t.id === background)?.light.opacityRef).toBe('opacity/40');
  expect(frost.contrast.find(pair => pair.foreground === foreground && pair.mode === 'light')?.status).toBe('fail');
}, 30000);
