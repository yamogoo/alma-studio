import { expect, it } from 'vitest';
import { defaultConfig, generateFoundations, ALMA_COLOR_TREATMENTS, ALMA_INTERACTION_STATES } from '../src/theme/editor/domain';
import { effectiveSurfaceTreatmentPattern } from '../src/theme/editor/surfaceModel';
import { surfaceOpacityRoleId } from '../src/theme/editor/tokenArchitecture';
import { parseTokenCode, tokenCode } from '../src/theme/editor/workbench/tokenCode';

it('round trips generated inputs without pinning any values and exposes all three state matrices', () => {
  const config = defaultConfig();
  const before = structuredClone(config);
  const source = tokenCode(config);
  expect(parseTokenCode(source, source.text)).toEqual({ count: 0, problems: [], apply: undefined });
  for (const treatment of ALMA_COLOR_TREATMENTS) {
    for (const state of ALMA_INTERACTION_STATES) {
      expect(source.fields.get(`${treatment}/opacity/root/${state}`)?.value).toBe('opacity/100');
      expect(source.fields.has(`${treatment}/root/${state}`)).toBe(false);
    }
    for (const channel of ['background', 'foreground', 'border']) {
      for (const state of ALMA_INTERACTION_STATES) {
        expect(source.fields.has(`${treatment}/opacity/${channel}/${state}`)).toBe(true);
        if (state !== 'default' || channel === 'border') expect(source.fields.has(`${treatment}/${channel}/${state}`)).toBe(true);
      }
    }
  }
  expect(config).toEqual(before);
});

it('edits state generation and opacity together and preserves other treatments and custom overrides', () => {
  const config = defaultConfig();
  config.themes.stateOverrides = { custom: { light: 'neutral/100', dark: 'neutral/500' } };
  const before = structuredClone(config);
  const source = tokenCode(config);
  const text = source.text
    .replace('solid/strategy : strategy = auto', 'solid/strategy : strategy = alpha-overlay')
    .replace('solid/background/hover : tone = 1', 'solid/background/hover : tone = -2')
    .replace('solid/foreground/pressed : tone = inherit', 'solid/foreground/pressed : tone = +3')
    .replace('transparent/opacity/root/hover : opacity = opacity/100', 'transparent/opacity/root/hover : opacity = opacity/0')
    .replace('solid/opacity/border/default : opacity = opacity/100', 'solid/opacity/border/default : opacity = opacity/80')
    .replace('surface/prominence/medium : tone = 1', 'surface/prominence/medium : tone = 3');
  const result = parseTokenCode(source, text);
  expect(result.problems).toEqual([]);
  expect(result.count).toBe(6);
  expect(config).toEqual(before);
  const preview = structuredClone(config);
  result.apply!(preview);
  expect(config).toEqual(before);
  result.apply!(config);
  expect(preview).toEqual(config);
  const pattern = config.themes.statePattern.treatmentPatterns!;
  expect(pattern.solid).toMatchObject({ strategy: 'alpha-overlay', toneOffsets: { hover: -2 } });
  expect(pattern.solid!.channelToneOffsets).toEqual({ foreground: { pressed: 3 } });
  expect(pattern.subtle).toEqual(before.themes.statePattern.treatmentPatterns!.subtle);
  expect(pattern.transparent).toBeUndefined();
  expect(config.themes.stateOverrides).toEqual(before.themes.stateOverrides);
  expect(config.themes.surfaceModel).toMatchObject({ tones: { medium: 3 } });
  expect(config.opacity.find(row => row.id === surfaceOpacityRoleId('transparent','hover','root'))?.reference).toBe('opacity/0');
  const id = surfaceOpacityRoleId('solid', 'default', 'border');
  expect(config.opacity.find(row => row.id === id)?.reference).toBe('opacity/80');
});

it('restores inheritance per channel without clearing other authored values', () => {
  const config = defaultConfig();
  const source = tokenCode(config);
  const result = parseTokenCode(source, source.text
    .replace('subtle/border/hover : tone = 6', 'subtle/border/hover : tone = inherit')
    .replace('subtle/border/default : tone = 5', 'subtle/border/default : tone = inherit'));
  expect(result.count).toBe(2);
  result.apply!(config);
  const pattern = effectiveSurfaceTreatmentPattern(config.themes.statePattern, 'subtle');
  expect(pattern.borderToneOffset).toBeUndefined();
  expect(pattern.channelToneOffsets?.border?.hover).toBeUndefined();
  expect(pattern.channelToneOffsets?.border?.pressed).toBe(7);
});

it('uses the active state generation units and checks percentage bounds', () => {
  const config = defaultConfig();
  const source = tokenCode(config);
  expect(source.fields.get('state/hover')?.type).toBe('tone');
  parseTokenCode(source, source.text.replace('state/transparency : preset = opaque', 'state/transparency : preset = glass')).apply!(config);
  const glass = tokenCode(config);
  expect(glass.fields.get('state/hover')?.value).toBe('1%');
  const edit = (value: string) => parseTokenCode(glass, glass.text.replace('state/hover : percentage = 1%', 'state/hover : percentage = ' + value));
  expect(edit('101%').problems).toHaveLength(1);
  expect(edit('4').problems).toHaveLength(1);
  edit('16%').apply!(config);
  expect(config.themes.statePattern.hover).toBe(16);
});

it('writes only changed Foundation steps, palette seeds and typography settings', () => {
  const config = defaultConfig();
  config.foundations.values = { 'radius/2': 13, 'blur/1': 7 };
  const source = tokenCode(config);
  const text = source.text.replace('spacing/4 : spacing = 4px', 'spacing/4 : spacing = 6.5px')
    .replace('radius/2 : radius = 13px', 'radius/2 : radius = inherit')
    .replace('weight/medium : font-weight = 500', 'weight/medium : font-weight = 550')
    .replace('color/accent : color = #4797FF', 'color/accent : color = #00aaff');
  const result = parseTokenCode(source, text);
  expect(result.problems).toEqual([]);
  expect(result.count).toBe(4);
  result.apply!(config);
  expect(config.foundations.values).toEqual({ 'spacing/4': 6.5, 'blur/1': 7 });
  expect(generateFoundations(config.foundations).find(t => t.name === 'spacing/4')?.value).toBe(6.5);
  expect(config.typography.weights.medium).toBe(550);
  expect(config.colors.sources.find(source => source.name === 'accent')?.hex).toBe('#00aaff');
});

it.each([
  ['solid/strategy : strategy = auto', 'solid/strategy : strategy = missing'],
  ['solid/background/hover : tone = 1', 'solid/background/hover : tone = 1.2'],
  ['solid/background/hover : tone = 1', 'solid/background/hover : number = 1'],
  ['solid/background/hover : tone = 1', 'solid/background/hover : tone = inherit'],
  ['solid/opacity/border/default : opacity = opacity/100', 'solid/opacity/border/default : opacity = opacity/57'],
  ['4px', '-4px'], ['4px', '4ms'], ['4px', 'NaNpx'], ['4px', '1e500px'],
  ['font-weight = 500', 'font-weight = 1001'],
  ['token solid/strategy : strategy = auto', ''],
  ['token solid/strategy : strategy = auto', 'token solid/background/hover : tone = 2'],
  ['solid/strategy', '__proto__'], ['solid/strategy', 'a b'],
])('refuses the entire batch on invalid input %s → %s', (from, to) => {
  const source = tokenCode(defaultConfig());
  const input = source.text.replace(from, to).replace('type/base : font-size = 16px', 'type/base : font-size = 20px');
  const result = parseTokenCode(source, input);
  expect(result.problems[0]?.line).toBeGreaterThan(0);
  expect(result.apply).toBeUndefined();
});
