import {expect, it} from 'vitest';
import {applySystemPreset, defaultConfig} from '../src/theme/editor/domain';
import {changeColorScale} from '../src/theme/editor/specializedEditors';
import {normalizeEditorConfig} from '../src/theme/editor/store';
import {generateTokenDocument} from '../src/theme/editor/tokenIo';
import {resetAppearanceReference, writeAppearanceReference} from '../src/theme/editor/tokenAuthoringMutations';

function project() {
  const draft = defaultConfig();
  applySystemPreset(draft, 'alma-default');
  const config = normalizeEditorConfig(draft);
  config.themes.strictContrastTarget = 'foreground';
  return config;
}
const path = (owner: string, role: string) => `theme/default/archetypes/${owner}/${role}/foreground`;
const roles = ['contrast', 'primary', 'secondary', 'tertiary', 'disabled', 'inverse'];

it('generates distinct Text and Icon roles in each mode, retaining the default Icon path', () => {
  const config = project();
  for (const level of ['off', 'AA', 'AAA'] as const) {
    config.themes.strictContrast = level;
    const doc = generateTokenDocument(config);
    expect(doc.theme.some(token => token.id === 'theme/default/archetypes/icon/foreground')).toBe(true);
    for (const owner of ['text', 'icon']) {
      for (const mode of ['light', 'dark'] as const) {
        const tones = roles.map(role => {
          const id = path(owner, role);
          const ref = doc.theme.find(token => token.id === id)![mode].colorRef;
          expect(ref).toMatch(/^neutral\/\d+$/);
          const checks = doc.contrast.filter(pair => pair.foreground === id && pair.mode === mode);
          expect(checks.length).toBeGreaterThan(0);
          for (const check of checks) {
            expect(check.kind).toBe(owner === 'icon' ? 'nonText' : 'text');
            expect(check.status, id).toBe(role === 'disabled' ? 'exempt' : 'pass');
            if (role === 'inverse') expect(check.background).toMatch(/(popover\/polarity\/inverse|tooltip)\/background$/);
          }
          return Number(ref.split('/')[1]);
        });
        expect(tones).toEqual([...new Set(tones)].sort((a,b) => mode === 'light' ? b-a : a-b));
      }
    }
  }
}, 30000);

it('keeps manual colors scoped to one role and mode, then regenerates on reset', () => {
  const config = project();
  config.themes.strictContrast = 'AA';
  const original = generateTokenDocument(config);
  for (const owner of ['text', 'icon']) {
    const id = path(owner, 'primary');
    writeAppearanceReference(config, {id, label:id, light:'neutral/0', dark:'neutral/0'}, 'dark', 'danger/500');
  }
  const saved = structuredClone(config);
  const edited = generateTokenDocument(config);
  expect(config).toEqual(saved);
  for (const owner of ['text', 'icon']) {
    const id = path(owner, 'primary');
    const token = edited.theme.find(row => row.id === id)!;
    expect(token.dark.colorRef).toBe('danger/500');
    expect(token.light).toEqual(original.theme.find(row => row.id === id)!.light);
    resetAppearanceReference(config, id, 'dark');
  }
  const reset = generateTokenDocument(config);
  for (const owner of ['text', 'icon']) {
    const id = path(owner, 'primary');
    expect(reset.theme.find(row => row.id === id)).toEqual(original.theme.find(row => row.id === id));
  }
}, 30000);

it('resolves roles against the available stops and preserves an authored inverse mode', () => {
  const config = project();
  config.themes.extended.code.enabled = true;
  changeColorScale(config, [0, 25, 75, 125, 225, 325, 425, 525, 625, 725, 825, 925, 975, 1000]);
  const inverse = config.themes.aliases.find(alias => alias.id === 'text/inverse/foreground')!;
  inverse.darkOrigin = 'user';
  inverse.dark = 'neutral/325';
  const doc = generateTokenDocument(config);
  expect(doc.theme.find(token => token.id === path('text','inverse'))!.dark.colorRef).toBe('neutral/325');
  for (const owner of ['text', 'icon']) {
    for (const role of roles) {
      const token = doc.theme.find(row => row.id === path(owner, role))!;
      for (const mode of ['light', 'dark'] as const) {
        expect(config.colors.steps).toContain(Number(token[mode].colorRef.split('/')[1]));
      }
    }
  }
}, 15000);
