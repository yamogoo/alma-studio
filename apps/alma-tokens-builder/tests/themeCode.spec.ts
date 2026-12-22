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
