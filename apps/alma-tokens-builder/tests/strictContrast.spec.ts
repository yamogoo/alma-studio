import {expect, it} from 'vitest';
import {applySystemPreset, defaultConfig} from '../src/theme/editor/domain';
import {normalizeEditorConfig} from '../src/theme/editor/store';
import {generateTokenDocument} from '../src/theme/editor/tokenIo';
import {appearancePath} from '../src/theme/editor/tokenArchitecture';
import {SURFACE_MODEL_ROOT} from '../src/theme/semanticPath';
import {resetAppearanceReference, writeAppearanceReference} from '../src/theme/editor/tokenAuthoringMutations';

const accent = 'theme/default/meta/color/accent';
const ring = 'theme/default/archetypes/accessibility/focusRing/border';
const ringWarnings = ['canvas/background', 'page/background', 'sidebar/mode/default/background'].map(path =>
  expect.objectContaining({
    foreground: ring, background: 'theme/default/archetypes/' + path,
    mode: 'light', kind: 'nonText', status: 'fail', minimum: 3,
  }),
);
const action = `${SURFACE_MODEL_ROOT}/intent/action/treatment/solid/prominence/low/state/default`;

for (const preset of ['alma-default', 'modern-ide', 'ios'] as const) {
  it(`checks strict contrast and the Light ring calibration in each ${preset} appearance`, () => {
    const draft = defaultConfig();
    applySystemPreset(draft, preset);
    const config = normalizeEditorConfig(draft);
    for (const level of ['AA', 'AAA'] as const) {
      config.themes.strictContrast = level;
      for (const appearance of Object.values(config.axes!.appearance)) {
        config.axes!.selection.appearance = appearance.id;
        const doc = generateTokenDocument(config);
        const errors = doc.contrast.filter(pair => pair.status === 'fail' || pair.status === 'unchecked');
        expect(errors, level + ' ' + appearance.id).toEqual(preset === 'alma-default' ? ringWarnings : []);
        if (preset === 'alma-default') expect(doc.theme.find(token => token.id === ring)?.light.colorRef).toBe('accent/550');
        expect(doc.appearanceContext.checks.pass).toBeGreaterThan(0);
        expect(doc.appearanceContext.checks.exempt).toBeGreaterThan(0);
        if (appearance.id.startsWith('alma-frost-')) {
          for (const id of [action + '/background', 'theme/default/archetypes/tooltip/background', 'theme/default/archetypes/popover/polarity/inverse/background']) {
            const background = doc.theme.find(token => token.id === id)!;
            expect(background[appearance.colorMode].opacityRef, id).toBe('opacity/40');
          }
        }
      }
    }
  }, 90000);
}

it('reports a failing manual Surface pair and restores automatic pairing on reset', () => {
  const draft = defaultConfig();
  applySystemPreset(draft, 'alma-default');
  const config = normalizeEditorConfig(draft);
  config.axes!.selection.appearance = 'alma-frost-light';
  config.themes.strictContrast = 'AAA';
  const channels = [action + '/foreground', action + '/background'];
  for (const id of channels) {
    writeAppearanceReference(config, {id, label:id, light:'action/0', dark:'action/0'}, 'light', 'action/500');
  }
  const before = structuredClone(config);
  const doc = generateTokenDocument(config);
  expect(config).toEqual(before);
  for (const id of channels) expect(doc.theme.find(token => token.id === id)?.light.colorRef).toBe('action/500');
  expect(doc.contrast.find(pair => pair.foreground === channels[0] && pair.mode === 'light')).toMatchObject({status:'fail',minimum:7});
  expect(doc.contrast.find(pair => pair.foreground === channels[0] && pair.mode === 'dark')).toMatchObject({status:'pass'});
  for (const id of channels) resetAppearanceReference(config, id, 'light');
  expect(generateTokenDocument(config).contrast.filter(check => check.mode === 'light' && (check.status === 'fail' || check.status === 'unchecked'))).toEqual(ringWarnings);
}, 30000);

it('recognizes saved Alma calibration while preserving edited modes in earlier drafts', () => {
  const draft = defaultConfig();
  applySystemPreset(draft, 'alma-default');
  for (const row of [...draft.themes.aliases, ...Object.values(draft.themes.stateOverrides ?? {})]) {
    if (row.lightOrigin === 'preset') row.lightOrigin = 'user';
    if (row.darkOrigin === 'preset') row.darkOrigin = 'user';
  }
  draft.systemPresetId = 'custom';
  draft.themes.strictContrast = 'AAA';
  draft.axes!.selection.appearance = 'alma-frost-light';
  const config = normalizeEditorConfig(draft);
  expect(generateTokenDocument(config).contrast.filter(check => check.mode === 'light' && (check.status === 'fail' || check.status === 'unchecked'))).toEqual(ringWarnings);
  const text = draft.themes.aliases.find(alias => alias.id === 'text/tertiary/foreground')!;
  text.light = 'neutral/50';
  const edited = normalizeEditorConfig(draft);
  expect(edited.themes.aliases.find(alias => alias.id === text.id)).toMatchObject({lightOrigin:'user',darkOrigin:'preset'});
  expect(generateTokenDocument(edited).appearanceContext.checks.fail).toBeGreaterThan(ringWarnings.length);
}, 30000);

it('upgrades the old automatic Light ring and restores the shared Accent after an edit', () => {
  const draft = defaultConfig();
  applySystemPreset(draft, 'alma-default');
  const alias = draft.themes.aliases.find(row => appearancePath(row) === ring)!;
  expect(alias).toMatchObject({light:'accent/550', lightOrigin:'preset', dark:'accent/400', darkOrigin:'auto'});
  alias.light = 'accent/500';
  alias.lightOrigin = 'auto';
  draft.themes.strictContrastTarget = 'foreground';
  const config = normalizeEditorConfig(draft);
  const read = () => generateTokenDocument(config).theme.find(token => token.id === ring)!;
  const calibrated = generateTokenDocument(config);
  const initial = calibrated.theme.find(token => token.id === ring)!;
  expect(initial.light.colorRef).toBe('accent/550');
  const legacy = structuredClone(config);
  delete legacy.colors.supplementalTones;
  const previous = generateTokenDocument(legacy);
  expect(initial.dark).toEqual(previous.theme.find(token => token.id === ring)!.dark);
  expect(calibrated.theme.filter(token => token.id !== ring)).toEqual(previous.theme.filter(token => token.id !== ring));
  writeAppearanceReference(config, {...alias, id:ring}, 'light', 'accent/500');
  expect(read().light.colorRef).toBe('accent/500');
  resetAppearanceReference(config, ring, 'light');
  expect(read()).toEqual(initial);
  const key = config.themes.default!.meta!.color!.accent;
  key.fromSurface = {...key.fromSurface, light:false};
  key.light = 'accent/700';
  expect(read().light.colorRef).toBe(accent);
  alias.lightOrigin = 'user';
  expect(normalizeEditorConfig(draft).themes.aliases.find(row => appearancePath(row) === ring)?.light).toBe('accent/500');
}, 30000);
