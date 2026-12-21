import {expect, it} from 'vitest';
import {ALMA_EXTENDED_ROOT, applySystemPreset, defaultConfig} from '../src/theme/editor/domain';
import {normalizeEditorConfig} from '../src/theme/editor/store';
import {appearancePath} from '../src/theme/editor/tokenArchitecture';
import {planContrastResets} from '../src/theme/editor/validationOverrides';
import {SURFACE_MODEL_ROOT} from '../src/theme/semanticPath';

function draft() {
  const config = defaultConfig();
  applySystemPreset(config, 'alma-default');
  return normalizeEditorConfig(config);
}

const root = SURFACE_MODEL_ROOT + '/intent/action/treatment/solid/prominence/low/state/default';
const foreground = root + '/foreground', background = root + '/background';
const failed = {
  foreground, background, appearance: 'light', status: 'fail', mode: 'light',
  overrides: {foreground: true, background: true},
} as const;

it('plans once per shared token and preserves overrides outside failed checks', () => {
  const config = draft();
  const states = config.themes.stateOverrides ??= {};
  const manual = {light: 'action/500', dark: 'action/50', lightOrigin: 'user', darkOrigin: 'user'} as const;
  states[foreground] = {...manual};
  states[background] = {...manual};
  const other = root + '/border';
  states[other] = {...manual};
  const before = structuredClone(config);
  const plan = planContrastResets(config, [
    failed, {...failed, appearance:'alma-frost-light'},
    {...failed, foreground:other, status:'unchecked'}, {...failed, foreground:other, status:'pass'},
  ]);
  expect(plan.tokenCount).toBe(2);
  expect(config).toEqual(before);
  plan.apply();
  for (const path of [foreground, background]) {
    expect(states[path]).toMatchObject({lightOrigin:'auto', darkOrigin:'user', dark:manual.dark});
  }
  expect(states[other]).toEqual(manual);
});

it('resets opacity alone without changing preset colors or the other mode', () => {
  const config = draft();
  const states = config.themes.stateOverrides ??= {};
  states[foreground] = {light:'action/500', dark:'action/50', lightOrigin:'preset', darkOrigin:'preset'};
  const overrides = config.themes.transparency.overrides;
  overrides[foreground] = {light:'alpha/10', dark:'opaque'};
  const check = {...failed, overrides:{foreground:true, background:false}};
  expect(planContrastResets(config, [{...check, status:'unchecked'}]).tokenCount).toBe(0);
  planContrastResets(config, [check]).apply();
  expect(overrides[foreground]).toEqual({dark:'opaque'});
  expect(states[foreground].lightOrigin).toBe('preset');
  expect(planContrastResets(config, [check]).tokenCount).toBe(0);
});

it('resets Code Colors and only the effective appearance override', () => {
  const config = draft();
  const codeId = 'code/syntax/keyword';
  config.themes.extended.code.overrides = {[codeId]:{light:'neutral/50',dark:'success/300'}};
  const alias = config.themes.aliases.find(item => item.id === 'text/tertiary/foreground')!;
  const {light, 'alma-frost-light': frost} = config.axes!.appearance;
  light.colorOverrides[alias.id] = 'neutral/900';
  frost.colorOverrides[alias.id] = 'neutral/50';
  const check = {...failed, foreground:appearancePath(alias), background:ALMA_EXTENDED_ROOT+'/'+codeId, appearance:frost.id};
  planContrastResets(config, [check]).apply();
  expect(frost.colorOverrides[alias.id]).toBeUndefined();
  expect(light.colorOverrides[alias.id]).toBe('neutral/900');
  expect(config.themes.extended.code.overrides[codeId]).toEqual({dark:'success/300'});
});

it('returns a manually edited standard alias to automatic color selection', () => {
  const config = draft();
  const alias = config.themes.aliases.find(item => item.id === 'text/tertiary/foreground')!;
  const dark = alias.dark;
  alias.light = 'neutral/50';
  alias.lightOrigin = 'user';
  planContrastResets(config, [{...failed, foreground:appearancePath(alias), overrides:{foreground:true,background:false}}]).apply();
  expect(alias.lightOrigin).toBe('auto');
  expect(alias.dark).toBe(dark);
});
