import { expect, it } from 'vitest';
import { defaultConfig } from '../src/theme/editor/domain';
import { themeCode } from '../src/theme/editor/themeCode';
import { emptyProduct } from '../src/theme/editor/workbench/product/contracts/model';
import { createThemeAxes } from '../src/theme/editor/themeAxes';

it('generates a Vue preset from Product DS and merges material and background modes', () => {
  const config = defaultConfig();
  config.axes ??= createThemeAxes(config.components.dimensions);
  config.axes.appearance.dark.backgroundLayers = { 'button/solid': { image: 'none' } };
  config.themes.surfaceMaterials = {
    modes: { dark: { materials: { liquidGlass: { frost: 0.23 } } } },
    components: { Button: { defaults: { material: 'liquidGlass' } } },
  };
  const product = emptyProduct();
  product.defaults.button = { size: 'lg' };
  const name = 'My "app"\nTheme';
  const source = themeCode(name, config, { colors: [], colorRoles: [] }, ['light', 'dark'], product);
  expect(source).toContain("type AlmaDefineTheme } from '@alma-tokens/ds-vue/theme'");
  expect(source).toContain('} satisfies AlmaDefineTheme)');
  expect(source).toContain('name: ' + JSON.stringify(name));
  expect(source).toContain('size: "lg"');
  expect(source).toContain('material: "liquidGlass"');
  expect(source).toContain('frost: 0.23');
  expect(source).toContain('image: "none"');
  expect(source).not.toContain('defineTheme, token');
  expect(product.defaults.button).toEqual({ size: 'lg' });
});

it('preserves Vue token links and resolves custom palette references to colors', () => {
  const colors = ['blue/500', 'custom/500'].map(name => ({ id: name, name, step: 500, hex: '#ABCDEF' }));
  const colorRoles = colors.map((color, index) => ({
    ...color, name: index ? 'danger/500' : 'accent/500', sourceRef: color.name,
  }));
  const source = themeCode('Alma', defaultConfig(), { colors, colorRoles }, ['light']);
  expect(source).toContain('"color.role.accent.500": token("color.palette.blue.500")');
  expect(source).toContain('"color.role.danger.500": "#ABCDEF"');
  expect(source).not.toContain('custom.500');
});

it('emits seeds, font and bindings once, with separate Vue extensions', async () => {
  const { generateColors, generateColorRoles } = await import('../src/theme/editor/domain');
  const config = defaultConfig();
  config.colors.sources = [
    { id: 'a', name: 'Lime', role: 'Accent', hex: '#D7F75B' },
    { id: 'b', name: 'Lime', role: 'Promo', hex: '#D7F75B' },
  ];
  config.typography.sansFont = 'My Font';
  const colors = generateColors(config.colors);
  const colorRoles = generateColorRoles(config.colors, colors);
  const source = themeCode('Branded', config, { colors, colorRoles }, ['alma-frost-light'], undefined,
    { tokens: { 'brand.gap': '12px' } });
  expect(source).toContain('base: almaFrostTheme');
  expect(source).toContain('sans: "My Font"');
  expect(source.match(/#D7F75B/g)).toHaveLength(1);
  expect(source).toContain('accent: "lime"');
  expect(source).toMatch(/extends: \{\s+roles: \{\s+promo: "lime"/);
  expect(source).toContain('"brand.gap": "12px"');
  expect(source).not.toMatch(/color\.(role|palette)\./);
});
