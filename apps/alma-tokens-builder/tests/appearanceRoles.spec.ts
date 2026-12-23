import { expect, it } from 'vitest';
import { defaultConfig, generateColorRoles, generateColors } from '../src/theme/editor/domain';
import { normalizeConfig, normalizeEditorConfig } from '../src/theme/editor/normalizeConfig';
import { themeCode } from '../src/theme/editor/themeCode';
import { exportTokenDocument, importTokenDocument } from '../src/theme/editor/tokenIo';
import { generateDtcgSystemDocument } from '../src/theme/editor/dtcgExport';
import { readRegistry } from '../src/theme/editor/dtcg/registry';
import { renderTokens } from '../src/theme/editor/dtcg/css';
import { prepareRegistry, resolvePackage } from '../src/theme/editor/dtcg/package';
import { appearanceColors, applyColorChanges, colorManifest } from '../src/theme/editor/runtimeColors';
import { scopeStyles } from '../src/theme/editor/engine/scopeStyles';
import { renamePalette } from '../src/theme/editor/specializedEditors';
import { flatten } from '../src/theme/editor/dtcg/graph';

function project() {
  const config = normalizeEditorConfig(defaultConfig());
  for (const [name, hex] of Object.entries({ ocean: '#123456', plum: '#8B5CF6', spare: '#ABCDEF' }))
    config.colors.sources.push({ id: name, name, hex, role: 'none' });
  config.colors.roles = { accent: 'ocean', action: 'plum', promo: 'ocean' };
  config.colors.light = { roles: { accent: 'plum' } };
  config.colors.dark = { roles: { action: 'ocean', promo: 'plum' } };
  return config;
}

it('uses one set of primitive scales, separating default, inherited and explicit roles', () => {
  const config = project();
  const colors = generateColors(config.colors);
  const roles = (mode?: 'light' | 'dark') => generateColorRoles(config.colors, colors, mode);
  const sources = (mode?: 'light' | 'dark') => Object.fromEntries(roles(mode).map(r => [r.name, r.sourceRef]));
  expect(sources()).toMatchObject({ 'accent/500': 'ocean/500', 'action/500': 'plum/500' });
  expect(sources('light')).toMatchObject({ 'accent/500': 'plum/500', 'action/500': 'plum/500', 'promo/500': 'ocean/500' });
  expect(sources('dark')).toMatchObject({ 'accent/500': 'ocean/500', 'action/500': 'ocean/500', 'promo/500': 'plum/500' });
  expect(colors.filter(c => c.name === 'spare/500')).toHaveLength(1);
  expect(colors.filter(c => c.name === 'plum/500')).toHaveLength(1);
  const code = themeCode('Alma', config, { colors, colorRoles: roles('light') }, ['light', 'dark']);
  expect(code).toMatch(/roles: \{\s+accent: "ocean"/);
  expect(code).toMatch(/light: \{\s+roles: \{\s+accent: "plum"/);
  expect(code).toMatch(/dark: \{\s+roles: \{\s+action: "ocean",\s+promo: "plum"/);
  expect(code).toMatch(/extends: \{\s+roles: \{\s+promo: "ocean"/);
  delete config.colors.light;
  expect(roles('light')).toEqual(roles());
  expect(generateColors(config.colors)).toEqual(colors);
  config.colors.dark = { roles: { accent: 'missing' } };
  expect(() => normalizeConfig(config)).toThrow(/dark.roles.*missing/);
});

it('preserves legacy assignments without introducing overrides', () => {
  const config = normalizeConfig(defaultConfig());
  const before = generateColorRoles(config.colors);
  expect(config.colors.light).toBeUndefined();
  expect(generateColorRoles(config.colors, undefined, 'dark')).toEqual(before);
  expect(generateColorRoles(config.colors, undefined, 'light')).toEqual(before);
});

it('round-trips aliases through editable JSON and DTCG and projects each mode into CSS', () => {
  const config = project();
  const options = { appearanceIds: ['light', 'dark', 'alma-frost-dark'], includeRecipes: false };
  const raw = exportTokenDocument(config, options);
  expect(importTokenDocument(raw).colors).toMatchObject(config.colors);
  const dtcg = generateDtcgSystemDocument(config, options);
  expect(dtcg.modifiers.appearance.contexts.dark[0]).toMatchObject({
    colors: { roles: { accent: { 500: { $value: '{colors.primitive.ocean.500}' } } } },
  });
  expect(importTokenDocument(JSON.stringify(dtcg)).colors).toMatchObject(config.colors);
  const registry = readRegistry(config, 'oklch', options);
  const alpha = appearanceColors(config.colors, 'alma', registry);
  expect(alpha.block).toMatch(/--alma-color-alpha-accent-500:\s*#8B5CF6/i);
  expect(alpha.themes).toMatch(/--alma-color-alpha-accent-500:\s*#123456/i);
  const model = prepareRegistry(registry, { prefix: 'alma' });
  for (const [appearance, name] of [['light', 'plum'], ['dark', 'ocean'], ['alma-frost-dark', 'ocean']]) {
    const tokens = flatten(resolvePackage(model, { appearance }));
    expect(tokens.get('alma.color.role.accent.500')?.$value).toBe('{alma.color.palette.' + name + '.500}');
  }
  for (const output of ['referenced', 'preview', 'runtime'] as const) {
    const { css } = renderTokens(registry, { prefix: 'alma' }, output);
    expect(css).toMatch(/--alma-color-role-accent-500:\s*var\(--alma-color-palette-plum-500\)/);
    expect(css).toMatch(/--alma-color-role-accent-500:\s*var\(--alma-color-palette-ocean-500\)/);
    expect(css).not.toMatch(/--alma-color-role-accent-500:\s*inherit/);
  }
}, 60000);

it('updates scoped UI aliases and keeps other consumers intact during runtime edits and renames', () => {
  const config = project();
  const { styles } = scopeStyles(config);
  expect(styles.light['--alma-color-role-accent-500']).toBe('var(--alma-color-palette-plum-500)');
  expect(styles.dark['--alma-color-role-accent-500']).toBe('var(--alma-color-palette-ocean-500)');
  const manifest = colorManifest(config.colors, 'alma', undefined, 'light');
  const next = applyColorChanges(config, manifest, { accent: { hex: '#AA5511' } }, 'light');
  expect(next.light?.roles?.accent).not.toBe('plum');
  expect(next.roles?.action).toBe('plum');
  expect(next.roles?.accent).toBe('ocean');
  const plum = config.colors.sources.find(source => source.name === 'plum')!;
  renamePalette(config, plum, 'berry');
  expect(config.colors.light?.roles?.accent).toBe('berry');
  expect(config.colors.dark?.roles?.promo).toBe('berry');
  expect(config.colors.roles?.action).toBe('berry');
}, 60000);
