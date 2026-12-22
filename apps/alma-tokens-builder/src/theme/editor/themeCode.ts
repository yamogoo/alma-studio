import { defineTheme, token, type AlmaThemeOverrides, type TokenPath, type TokenOverrides } from '@alma-tokens/ds-vue/theme';
import { isTokenPath } from '@alma-tokens/tokens/theme';
import { paintLibrary } from './backgroundLayers';
import { publicName } from './dtcg/naming';
import { colorScaleMetadata } from './dtcg/registry';
import type { ColorRoleToken, ColorToken, ThemeBuilderConfig } from './domain';
import { productCatalog } from './workbench/product/axes';
import { themePatch } from './workbench/product/contracts/catalog';
import { emptyProduct, type Product } from './workbench/product/contracts/model';

type Colors = { colors: ColorToken[]; colorRoles: ColorRoleToken[] };

function colorPath(color: ColorToken, family: 'palette' | 'role') {
  const path = publicName(colorScaleMetadata(color, family), { prefix: 'alma' }).slice('alma.'.length);
  return isTokenPath(path) ? path : undefined;
}

// Custom palettes can feed a public role even when the palette itself has no Vue path.
function themeColors({ colors, colorRoles }: Colors) {
  const palette = new Map<string, TokenPath>();
  const entries = new Map<TokenPath, string | ReturnType<typeof token>>();
  for (const color of colors) {
    const path = colorPath(color, 'palette');
    if (!path) continue;
    palette.set(color.name, path);
    entries.set(path, color.hex);
  }
  for (const role of colorRoles) {
    const path = colorPath(role, 'role');
    if (!path) continue;
    const source = palette.get(role.sourceRef);
    entries.set(path, source ? token(source) : role.hex);
  }
  return entries;
}

export function themeCode(name: string, config: ThemeBuilderConfig, generated: Colors, appearances: string[], product: Product = emptyProduct()) {
  const patch = themePatch(product, { catalog: productCatalog, surfaceMaterials: config.themes.surfaceMaterials });
  const modes = { ...patch.modes };
  for (const id of appearances) {
    const appearance = config.axes?.appearance[id];
    if (appearance?.backgroundLayers) {
      const mode = appearance.colorMode;
      modes[mode] = { ...modes[mode], backgrounds: appearance.backgroundLayers };
    }
  }
  const colors = themeColors(generated);
  const overrides: AlmaThemeOverrides = {
    ...patch,
    components: Object.keys(patch.components ?? {}).length ? patch.components : undefined,
    ...paintLibrary(config),
    modes: Object.keys(modes).length ? modes : undefined,
  };
  const tokens: TokenOverrides = Object.fromEntries(colors);
  defineTheme({ name, ...overrides, tokens });

  const { gradients, assets, ...settings } = overrides;
  const fields = (values: object) => JSON.stringify(values, null, 2)
    .slice(2, -2)
    .replace(/^( +)"([a-zA-Z_$][\w$]*)":/gm, (_, space, key) =>
      space + (key === '__proto__' ? '["__proto__"]' : key) + ':');
  const references = [...colors.values()].some(value => typeof value !== 'string');
  // Contextual typing keeps gradient layers and stops compatible with the Vue contract.
  const lines = [
    `import { defineTheme${references ? ', token' : ''}, type AlmaThemeInput } from '@alma-tokens/ds-vue/theme'`,
    '',
    'export const almaTheme = defineTheme({',
    fields({ name, ...settings }) + ',',
  ];
  if (colors.size) {
    lines.push('  tokens: {');
    for (const [path, value] of colors) {
      const expression = typeof value === 'string' ? JSON.stringify(value) : `token(${JSON.stringify(value.path)})`;
      lines.push(`    ${JSON.stringify(path)}: ${expression},`);
    }
    lines.push('  },');
  }
  const library = fields({ gradients, assets });
  if (library) lines.push(library + ',');
  return [...lines, '} satisfies AlmaThemeInput)'].join('\n');
}
