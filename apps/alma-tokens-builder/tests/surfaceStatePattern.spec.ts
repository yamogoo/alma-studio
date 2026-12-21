import { expect, it } from 'vitest';
import { defaultConfig, applySystemPreset } from '../src/theme/editor/domain';
import { normalizeEditorConfig } from '../src/theme/editor/store';
import { generateTokenDocument } from '../src/theme/editor/tokenIo';
import { SURFACE_MODEL_ROOT } from '../src/theme/semanticPath';
import { setInteractiveBase } from '../src/theme/editor/interactiveInheritance';
import { writeAppearanceReference } from '../src/theme/editor/tokenAuthoringMutations';
import { DEFAULT_SURFACE_STATE_TONES, defaultSurfaceTreatmentPattern, effectiveSurfaceTreatmentPattern } from '../src/theme/editor/surfaceModel';

const path = (state: string, prominence = 'low', intent = 'neutral') =>
  `${SURFACE_MODEL_ROOT}/intent/${intent}/treatment/solid/prominence/${prominence}/state/${state}/background`;
const basePath = (intent: string) => `${SURFACE_MODEL_ROOT}/intent/${intent}`;

it('uses independent palette step offsets for all Surface states in both modes', () => {
  const draft = defaultConfig();
  applySystemPreset(draft, 'alma-default');
  const config = normalizeEditorConfig(draft);
  delete config.themes.stateOverrides?.[path('pressed')];
  setInteractiveBase(config, basePath('neutral'), 'light', 'neutral/500');
  setInteractiveBase(config, basePath('neutral'), 'dark', 'neutral/500');
  const document = generateTokenDocument(config);
  const token = (state: string) => document.theme.find(t => t.id === path(state))!;
  expect(config.themes.statePattern.toneOffsets).toEqual(DEFAULT_SURFACE_STATE_TONES);
  expect(['default', 'hover', 'pressed', 'focused', 'selected', 'disabled'].map(state => token(state).light.colorRef)).toEqual(
    ['neutral/500', 'neutral/600', 'neutral/700', 'neutral/600', 'neutral/600', 'neutral/400'],
  );
  expect(['default', 'hover', 'pressed', 'focused', 'selected', 'disabled'].map(state => token(state).dark.colorRef)).toEqual(
    ['neutral/500', 'neutral/400', 'neutral/300', 'neutral/400', 'neutral/400', 'neutral/600'],
  );

  // A local override keeps its authored color and does not freeze the other mode.
  writeAppearanceReference(config, { id: path('pressed'), label: 'Pressed', light: 'neutral/700', dark: 'neutral/300' }, 'light', 'neutral/200');
  config.themes.statePattern.toneOffsets = { ...DEFAULT_SURFACE_STATE_TONES, pressed: 3 };
  const updated = generateTokenDocument(config);
  const pressed = updated.theme.find(t => t.id === path('pressed'))!;
  expect(pressed.light.colorRef).toBe('neutral/200');
  expect(pressed.dark.colorRef).toBe('neutral/200');
  expect(updated.theme.find(t => t.id === path('selected'))?.light.colorRef).toBe('neutral/600');
  expect(updated.theme.find(t => t.id === path('pressed', 'medium'))?.dark.colorRef).toBe('neutral/100');
}, 15000);

it('calibrates the Alma Default neutral and inverse Solid Low surfaces in both appearances', () => {
  const draft = defaultConfig();
  applySystemPreset(draft, 'alma-default');
  const config = normalizeEditorConfig(draft);
  const light = generateTokenDocument(config);
  config.axes!.selection.appearance = 'dark';
  const documents = { light, dark: generateTokenDocument(config) };
  const states = ['default', 'hover', 'pressed', 'focused', 'selected', 'disabled'];
  const channels = ['background', 'foreground', 'border'];
  const references = (mode: 'light' | 'dark', intent = 'neutral') => states.map(state => channels.map(channel => {
    const token = documents[mode].theme.find(t => t.id === path(state, 'low', intent).replace(/background$/, channel))!;
    return token[mode].colorRef;
  }));
  expect(references('light')).toEqual([
    ['neutral/50', 'neutral/600', 'neutral/50'],
    ['neutral/100', 'neutral/600', 'neutral/100'],
    ['neutral/300', 'neutral/800', 'neutral/300'],
    ['neutral/100', 'neutral/600', 'neutral/100'],
    ['neutral/100', 'neutral/600', 'neutral/100'],
    ['neutral/25', 'neutral/300', 'neutral/25'],
  ]);
  expect(references('dark')).toEqual([
    ['neutral/800', 'neutral/50', 'neutral/800'],
    ['neutral/700', 'neutral/25', 'neutral/700'],
    ['neutral/600', 'neutral/25', 'neutral/600'],
    ['neutral/700', 'neutral/25', 'neutral/700'],
    ['neutral/700', 'neutral/25', 'neutral/700'],
    ['neutral/900', 'neutral/500', 'neutral/900'],
  ]);
  expect(references('light', 'neutralInverse')).toEqual([
    ['neutral/950', 'neutral/50', 'neutral/950'],
    ['neutral/800', 'neutral/100', 'neutral/800'],
    ['neutral/700', 'neutral/50', 'neutral/700'],
    ['neutral/975', 'neutral/100', 'neutral/975'],
    ['neutral/975', 'neutral/100', 'neutral/975'],
    ['neutral/900', 'neutral/500', 'neutral/900'],
  ]);
  expect(references('dark', 'neutralInverse')).toEqual([
    ['neutral/25', 'neutral/950', 'neutral/25'],
    ['neutral/50', 'neutral/900', 'neutral/50'],
    ['neutral/100', 'neutral/900', 'neutral/100'],
    ['neutral/25', 'neutral/900', 'neutral/25'],
    ['neutral/25', 'neutral/900', 'neutral/25'],
    ['neutral/100', 'neutral/400', 'neutral/100'],
  ]);
  for (const mode of ['light', 'dark'] as const) for (const intent of ['neutral', 'neutralInverse']) {
    const document = documents[mode];
    for (const state of states) for (const channel of channels) {
      const token = document.theme.find(t => t.id === path(state, 'low', intent).replace(/background$/, channel))!;
      const reference = token[mode].opacityRef;
      expect(document.opacity.find(role => role.id === reference)?.reference ?? reference ?? 'opacity/100').toBe(channel === 'background' ? 'opacity/80' : 'opacity/100');
    }
    const checks = document.contrast.filter(check => check.background.startsWith(`${basePath(intent)}/treatment/solid/prominence/low/`));
    expect(checks).toHaveLength(12);
    expect(checks.every(check => check.status === 'pass' || check.status === 'exempt')).toBe(true);
    expect(document.contrast.filter(check => check.background.startsWith(`${basePath(intent)}/treatment/solid/`) && check.status === 'fail')).toEqual([]);
  }
}, 15000);

it('generates independent foreground and border offsets, preserving authored colors and inherited states', () => {
  const draft = defaultConfig();
  applySystemPreset(draft, 'alma-default');
  draft.themes.statePattern.channelToneOffsets = { foreground: { hover: 7 }, border: { hover: 3 } };
  const config = normalizeEditorConfig(draft);
  const references = (document: ReturnType<typeof generateTokenDocument>, state: string, mode: 'light' | 'dark', prominence = 'low') =>
    ['background', 'foreground', 'border'].map(channel => document.theme.find(token => token.id === path(state, prominence).replace(/background$/, channel))![mode].colorRef);

  const generated = generateTokenDocument(config);
  expect(references(generated, 'hover', 'light')).toEqual(['neutral/100', 'neutral/700', 'neutral/300']);
  expect(references(generated, 'hover', 'dark')).toEqual(['neutral/700', 'neutral/0', 'neutral/500']);
  expect(references(generated, 'hover', 'light', 'medium')[2]).toBe('neutral/400');
  expect(references(generated, 'focused', 'light')).toEqual(['neutral/100', 'neutral/600', 'neutral/100']);

  const border = path('hover').replace(/background$/, 'border');
  const foreground = path('hover').replace(/background$/, 'foreground');
  writeAppearanceReference(config, { id: border, label: 'Hover border', light: 'neutral/300', dark: 'neutral/500' }, 'light', 'neutral/400');
  writeAppearanceReference(config, { id: foreground, label: 'Hover text', light: 'neutral/700', dark: 'neutral/0' }, 'light', 'neutral/800');
  config.themes.statePattern.toneOffsets = { ...DEFAULT_SURFACE_STATE_TONES, hover: 2 };
  const updated = generateTokenDocument(config);
  expect(references(updated, 'hover', 'light')).toEqual(['neutral/200', 'neutral/800', 'neutral/400']);
  expect(references(updated, 'hover', 'dark')).toEqual(['neutral/600', 'neutral/0', 'neutral/500']);
  expect(config.themes.statePattern.channelToneOffsets).toEqual({ foreground: { hover: 7 }, border: { hover: 3 } });
}, 15000);

it('keeps state generation and channel offsets independent for each Surface treatment', () => {
  const draft = defaultConfig();
  applySystemPreset(draft, 'alma-default');
  const config = normalizeEditorConfig(draft);
  setInteractiveBase(config, basePath('neutral'), 'light', 'neutral/500');
  setInteractiveBase(config, basePath('neutral'), 'dark', 'neutral/500');
  const pattern = config.themes.statePattern;
  delete pattern.treatmentPatterns;
  pattern.channelToneOffsets = { foreground: { focused: 2 } };
  const solid = effectiveSurfaceTreatmentPattern(pattern, 'solid', config.themes.transparency);
  const subtle = effectiveSurfaceTreatmentPattern(pattern, 'subtle', config.themes.transparency);
  const transparent = effectiveSurfaceTreatmentPattern(pattern, 'transparent', config.themes.transparency);
  solid.toneOffsets.hover = 1;
  subtle.toneOffsets.hover = 2;
  subtle.channelToneOffsets!.foreground!.hover = 2;
  subtle.channelToneOffsets!.border = { hover: 0 };
  transparent.toneOffsets.hover = -1;
  expect(pattern.channelToneOffsets.foreground).toEqual({ focused: 2 });
  expect(solid.channelToneOffsets?.foreground).toEqual({ focused: 2 });
  pattern.treatmentPatterns = { solid, subtle, transparent };

  const reference = (document: ReturnType<typeof generateTokenDocument>, treatment: string, mode: 'light' | 'dark', channel = 'background') =>
    document.theme.find(token => token.id === path('hover').replace('/solid/', `/${treatment}/`).replace(/background$/, channel))![mode].colorRef;
  const document = generateTokenDocument(config);
  expect(['solid', 'subtle', 'transparent'].map(treatment => reference(document, treatment, 'light'))).toEqual(['neutral/600', 'neutral/700', 'neutral/400']);
  expect(['solid', 'subtle', 'transparent'].map(treatment => reference(document, treatment, 'dark'))).toEqual(['neutral/400', 'neutral/300', 'neutral/600']);
  expect(reference(document, 'subtle', 'light', 'foreground')).toBe('neutral/950');
  expect(reference(document, 'subtle', 'light', 'border')).toBe('neutral/500');
  expect(reference(document, 'subtle', 'dark', 'border')).toBe('neutral/500');

  transparent.strategy = 'alpha-overlay';
  const restored = normalizeEditorConfig(config);
  const updated = generateTokenDocument(restored);
  expect(['solid', 'subtle', 'transparent'].map(treatment => reference(updated, treatment, 'light'))).toEqual(['neutral/600', 'neutral/700', 'neutral/500']);
  expect(restored.themes.statePattern.treatmentPatterns?.transparent?.strategy).toBe('alpha-overlay');
}, 15000);

it('uses the calibrated Subtle pattern in new configurations and Alma Default', () => {
  const expected = {
    strategy: 'auto',
    toneOffsets: {hover:1,pressed:2,focused:1,selected:1,disabled:-1},
    channelToneOffsets: {
      foreground: {hover:1,pressed:2,focused:1,selected:1,disabled:-1},
      border: {hover:6,pressed:7,focused:6,selected:6,disabled:3},
    },
    borderToneOffset: 5,
  };
  expect(defaultSurfaceTreatmentPattern('subtle')).toEqual(expected);
  const config = defaultConfig();
  expect(config.themes.statePattern.treatmentPatterns?.subtle).toEqual(expected);
  applySystemPreset(config, 'alma-default');
  const restored = normalizeEditorConfig(config);
  expect(restored.themes.statePattern.treatmentPatterns?.subtle).toEqual(expected);
  expect(restored.themes.statePattern.treatmentPatterns?.solid).toBeUndefined();
  expect(restored.themes.statePattern.treatmentPatterns?.transparent).toBeUndefined();
});

it('measures the calibrated Subtle border pattern from Default Background', () => {
  const draft = defaultConfig();
  applySystemPreset(draft, 'alma-default');
  const config = normalizeEditorConfig(draft);
  const treatmentPath = `${basePath('neutral')}/treatment/subtle`;
  setInteractiveBase(config, treatmentPath, 'light', 'neutral/0');
  setInteractiveBase(config, treatmentPath, 'dark', 'neutral/950');
  const document = generateTokenDocument(config);
  const states = ['default', 'hover', 'pressed', 'focused', 'selected', 'disabled'];
  const borderReferences = (mode: 'light' | 'dark') => states.map(state =>
    document.theme.find(token => token.id === path(state).replace('/solid/', '/subtle/').replace(/background$/, 'border'))![mode].colorRef);
  expect(borderReferences('light')).toEqual(['neutral/300', 'neutral/400', 'neutral/500', 'neutral/400', 'neutral/400', 'neutral/100']);
  expect(borderReferences('dark')).toEqual(['neutral/500', 'neutral/400', 'neutral/300', 'neutral/400', 'neutral/400', 'neutral/700']);
}, 15000);

it('defaults the global Surface border offset to zero and preserves saved values', () => {
  const draft = defaultConfig();
  applySystemPreset(draft, 'alma-default');
  const model = draft.themes.surfaceModel;
  if (model?.version !== 3) throw new Error('Expected the Low-based Surface model');
  expect(model.borderToneOffset).toBe(0);
  delete model.borderToneOffset;
  expect(normalizeEditorConfig(draft).themes.surfaceModel).toMatchObject({borderToneOffset: 0});
  model.borderToneOffset = 1;
  expect(normalizeEditorConfig(draft).themes.surfaceModel).toMatchObject({borderToneOffset: 1});
});

it('allows each treatment to override the Default Border offset and inherit the global value again', () => {
  const draft = defaultConfig();
  applySystemPreset(draft, 'alma-default');
  const config = normalizeEditorConfig(draft);
  const pattern = config.themes.statePattern;
  const reference = (document: ReturnType<typeof generateTokenDocument>, treatment: string, state: string, mode: 'light' | 'dark') =>
    document.theme.find(token => token.id === path(state).replace('/solid/', `/${treatment}/`).replace(/background$/, 'border'))![mode].colorRef;
  const original = generateTokenDocument(config);
  const solid = effectiveSurfaceTreatmentPattern(pattern, 'solid', config.themes.transparency);
  solid.borderToneOffset = 2;
  pattern.treatmentPatterns = {...pattern.treatmentPatterns,solid};
  const updated = generateTokenDocument(config);
  expect(reference(updated, 'solid', 'default', 'light')).toBe('neutral/200');
  expect(reference(updated, 'solid', 'default', 'dark')).toBe('neutral/600');
  expect(reference(updated, 'solid', 'hover', 'light')).toBe('neutral/300');
  expect(reference(updated, 'solid', 'hover', 'dark')).toBe('neutral/500');
  expect(reference(updated, 'subtle', 'default', 'light')).toBe(reference(original, 'subtle', 'default', 'light'));
  expect(reference(updated, 'transparent', 'default', 'dark')).toBe(reference(original, 'transparent', 'default', 'dark'));

  solid.channelToneOffsets = { border: { hover: 5 } };
  const independent = generateTokenDocument(config);
  expect(reference(independent, 'solid', 'hover', 'light')).toBe('neutral/500');
  expect(reference(independent, 'solid', 'hover', 'dark')).toBe('neutral/300');
  delete solid.borderToneOffset;
  delete solid.channelToneOffsets;
  const restored = generateTokenDocument(config);
  expect(reference(restored, 'solid', 'default', 'light')).toBe(reference(original, 'solid', 'default', 'light'));
  expect(reference(restored, 'solid', 'hover', 'dark')).toBe(reference(original, 'solid', 'hover', 'dark'));
}, 15000);

it('migrates historical defaults while retaining a custom legacy tone pattern', () => {
  const draft = defaultConfig();
  delete draft.themes.statePattern.toneOffsets;
  expect(normalizeEditorConfig(draft).themes.statePattern.toneOffsets).toEqual(DEFAULT_SURFACE_STATE_TONES);
  draft.themes.statePattern.hover = 2;
  draft.themes.statePattern.pressed = 3;
  expect(normalizeEditorConfig(draft).themes.statePattern.toneOffsets).toEqual({ hover: 2, pressed: 3, focused: 1, selected: 3, disabled: -1 });
  draft.themes.statePattern.strategy = 'alpha-overlay';
  draft.themes.statePattern.hover = 8;
  draft.themes.statePattern.pressed = 12;
  expect(normalizeEditorConfig(draft).themes.statePattern.toneOffsets).toEqual(DEFAULT_SURFACE_STATE_TONES);
});
