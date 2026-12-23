import { almaFrostTheme, defaultTheme, defineTheme, token, type AlmaThemeOverrides, type TokenOverrides, type TokenPath } from '@alma-tokens/ds-vue/theme';
import { colorAtStep, colorPrimitiveName, DEFAULT_COLOR_PROFILE } from '@alma-tokens/colors';
import { createTypographyConfig } from '@alma-tokens/typography';
import { isTokenPath } from '@alma-tokens/tokens/theme';
import { paintLibrary } from './backgroundLayers';
import { publicName } from './dtcg/naming';
import { colorScaleMetadata } from './dtcg/registry';
import { generateColorRoles, type ColorRoleToken, type ColorToken, type ThemeBuilderConfig } from './domain';
import { productCatalog } from './workbench/product/axes';
import { themePatch } from './workbench/product/contracts/catalog';
import { emptyProduct, type Product } from './workbench/product/contracts/model';

type Colors = { colors: ColorToken[]; colorRoles: ColorRoleToken[] };
type Extensions = NonNullable<AlmaThemeOverrides['extends']>;
const family = (name: string) => name.slice(0, name.lastIndexOf('/'));
export const paletteName = (name: string) => colorPrimitiveName(name) === 'violete' ? 'violet' : colorPrimitiveName(name);

export function roleBindings(roles: ColorRoleToken[]) {
  const bindings = new Map<string, string>();
  for (const role of roles) {
    const name = family(role.name);
    if (!bindings.has(name) || role.step === 500) bindings.set(name, paletteName(family(role.sourceRef)));
  }
  return bindings;
}

function themeColors(config: ThemeBuilderConfig['colors'], generated: Colors) {
  const colors = new Map<string, NonNullable<AlmaThemeOverrides['colors']>[string]>();
  for (const source of config.sources) {
    const name = paletteName(source.name);
    if (colors.has(name)) continue;
    const { hex, algorithm } = source;
    const samples = new Map<number, string>();
    if (config.recovery) {
      for (const color of generated.colors) {
        if (paletteName(family(color.name)) === name && colorAtStep(source, algorithm ?? config.profile, color.step) !== color.hex)
          samples.set(color.step, color.hex);
      }
    }
    colors.set(name, algorithm || samples.size ? { hex, algorithm, samples: samples.size ? Object.fromEntries(samples) : undefined } : hex);
  }
  const roles = new Map<string, string>(), extra = new Map<string, string>();
  // The live preview may already contain a mode override. Emit defaults independently.
  const defaults = config.light || config.dark || config.roles
    ? generateColorRoles(config, generated.colors) : generated.colorRoles;
  const bindings = roleBindings(defaults);
  for (const [name, palette] of bindings) {
    if (!colors.has(palette)) continue;
    const role = name.replaceAll('/', '.');
    (isTokenPath('color.role.' + role + '.500') ? roles : extra).set(role, palette);
  }
  // A recovered role can point at a different palette or tone for a single stop.
  const tokens = new Map<TokenPath, string | ReturnType<typeof token>>();
  for (const role of defaults) {
    const palette = paletteName(family(role.sourceRef));
    const step = role.sourceRef.split('/').at(-1);
    if (colors.has(palette) && palette === bindings.get(family(role.name)) && step === String(role.step)) continue;
    const path = publicName(colorScaleMetadata(role, 'role'), { prefix: 'alma' }).slice(5);
    const source = 'color.palette.' + palette + '.' + step;
    if (isTokenPath(path)) tokens.set(path, isTokenPath(source) ? token(source) : role.hex);
  }
  return { colors: Object.fromEntries(colors), roles: Object.fromEntries(roles), extra, tokens };
}

const defaults = createTypographyConfig();
function themeFont(type: ThemeBuilderConfig['typography']) {
  return {
    sans: type.sansFont, mono: type.monoFont,
    display: type.displayFont === type.sansFont ? undefined : type.displayFont,
    heading: type.headingFont === type.sansFont ? undefined : type.headingFont,
    baseSize: type.baseSize, scale: type.scale,
    model: type.model === defaults.model ? undefined : type.model,
    lineHeightMode: type.lineHeightMode === defaults.lineHeightMode ? undefined : type.lineHeightMode,
    weights: JSON.stringify(type.weights) === JSON.stringify(defaults.weights) ? undefined : type.weights,
    enabledRoles: JSON.stringify(type.enabledRoles) === JSON.stringify(defaults.enabledRoles) ? undefined : type.enabledRoles,
    calibration: Object.keys(type.calibration ?? {}).length ? type.calibration : undefined,
  };
}

export function themeCode(name: string, config: ThemeBuilderConfig, generated: Colors, appearances: string[],
  product: Product = emptyProduct(), extensions: Extensions = {}) {
  const patch = themePatch(product, { catalog: productCatalog, surfaceMaterials: config.themes.surfaceMaterials });
  const modes = { ...patch.modes };
  for (const id of appearances) {
    const appearance = config.axes?.appearance[id];
    if (!appearance) continue;
    const mode = appearance.colorMode;
    const inherited = appearance.inherits && config.axes?.appearance[appearance.inherits];
    const type = { ...(inherited && inherited.typographyOverrides), ...appearance.typographyOverrides };
    if (Object.keys(type).length) {
      const { sansFont: sans, displayFont: display, monoFont: mono, ...metrics } = type;
      modes[mode] = { ...modes[mode], font: { sans, display, mono, ...metrics } };
    }
    if (appearance.backgroundLayers) modes[mode] = { ...modes[mode], backgrounds: appearance.backgroundLayers };
  }
  const { colors, roles, extra, tokens } = themeColors(config.colors, generated);
  function appearance(mode: 'light' | 'dark') {
    const bindings = Object.entries(config.colors[mode]?.roles ?? {});
    if (!bindings.length) return;
    return { roles: Object.fromEntries(bindings.map(([role, seed]) => [role.replaceAll('/', '.'), paletteName(seed)])) };
  }
  // Recovered per-stop exceptions belong only to modes still using the original family.
  for (const [path, value] of tokens) {
    const role = path.slice('color.role.'.length, path.lastIndexOf('.')).replaceAll('.', '/');
    if (!config.colors.light?.roles?.[role] && !config.colors.dark?.roles?.[role]) continue;
    tokens.delete(path);
    for (const mode of ['light', 'dark'] as const) {
      if (config.colors[mode]?.roles?.[role]) continue;
      modes[mode] = { ...modes[mode], tokens: { ...modes[mode]?.tokens, [path]: value } };
    }
  }
  const overrides: AlmaThemeOverrides = {
    font: themeFont(config.typography),
    colorProfile: config.colors.profile === DEFAULT_COLOR_PROFILE ? undefined : config.colors.profile,
    colors, roles, light: appearance('light'), dark: appearance('dark'),
    ...patch,
    components: Object.keys(patch.components ?? {}).length ? patch.components : undefined,
    modes: Object.keys(modes).length ? modes : undefined,
    extends: { roles: { ...Object.fromEntries(extra), ...extensions.roles }, tokens: extensions.tokens ?? {} },
  };
  const library = paintLibrary(config);
  const frost = appearances.some(id => id === 'alma-frost-light' || id === 'alma-frost-dark');
  const base = frost ? 'almaFrostTheme' : 'defaultTheme';
  const exceptions: TokenOverrides = Object.fromEntries(tokens);
  defineTheme({ name, base: frost ? almaFrostTheme : defaultTheme, ...overrides, ...library, tokens: exceptions });
  const fields = (values: object) => JSON.stringify(values, null, 2)
    .slice(2, -2)
    .replace(/^( +)"([a-zA-Z_$][\w$]*)":/gm, (_, space, key) =>
      space + (key === '__proto__' ? '["__proto__"]' : key) + ':');
  const references = [...tokens.values()].some(value => typeof value !== 'string');
  const lines = [
    `import { ${base}, defineTheme${references ? ', token' : ''}, type AlmaDefineTheme } from '@alma-tokens/ds-vue/theme'`,
    '',
    'export const almaTheme = defineTheme({',
    `  name: ${JSON.stringify(name)},`,
    `  base: ${base},`,
    fields(overrides) + ',',
  ];
  if (tokens.size) {
    lines.push('  tokens: {');
    for (const [path, value] of tokens) {
      const expression = typeof value === 'string' ? JSON.stringify(value) : `token(${JSON.stringify(value.path)})`;
      lines.push(`    ${JSON.stringify(path)}: ${expression},`);
    }
    lines.push('  },');
  }
  const paints = fields(library);
  if (paints) lines.push(paints + ',');
  return [...lines, '} satisfies AlmaDefineTheme)'].join('\n');
}
