import { generateAlmaFoundations } from '@alma-tokens/foundations';
import { declarationBlock, scopeDeclarations } from '@alma-tokens/core-tokens/css-scopes';
import { readProfile } from './runtimeProfile.mjs';

/** Generate only compatible geometry foundations and their shared dependent aliases.
 * The specialized profiles have their own vocabulary and are supplied by consumers. */
export function buildPlatformProfiles(runtime) {
  const blocks = readProfile(runtime);
  const base = new Map([...blocks.get(':root'), ...blocks.get(':root, [data-density="default"]')]);
  const overridesByProfile = new Map();
  for (const platform of ['web', 'desktop', 'mobile', 'hmi']) {
    const foundations = generateAlmaFoundations({ platform, spacingBase: 1, sizingBase: 1, radiusBase: 8, strokeBase: 2, elevation: 'medium' });
    const declarations = new Map();
    for (const token of foundations) {
      const [module, ...parts] = token.name.split('/');
      if (!['sizing', 'spacing', 'container', 'breakpoint', 'radius', 'strokeWidth'].includes(module)) continue;
      const name = `--alma-sizing-${module === 'sizing' ? 'size' : module.toLowerCase()}-${parts.join('-').toLowerCase()}`;
      if (base.has(name)) declarations.set(name, `${token.value}px`);
    }
    overridesByProfile.set(platform, declarations);
  }
  // The bundled Vue profile is calibrated on desktop-modern-ide.
  const primitiveNames = new Set([...overridesByProfile.values()].flatMap(map => [...map.keys()]));
  overridesByProfile.set('desktop-modern-ide', new Map([...primitiveNames].map(name => [name, base.get(name)])));
  const aliases = scopeDeclarations(base, new Map(), primitiveNames);
  for (const name of primitiveNames) aliases.delete(name);
  const selectors = [...overridesByProfile.keys()].map(profile => `[data-alma-foundation-profile="${profile}"]`);
  const aliasSelector = `:where(${selectors.join(', ')})`;
  const densityAliases = ['compact', 'comfortable'].map(density => {
    const context = new Map([...base, ...blocks.get(`[data-density="${density}"]`)]);
    const scoped = scopeDeclarations(context, new Map(), primitiveNames);
    const changed = new Map([...scoped].filter(([name, value]) => aliases.has(name) && aliases.get(name) !== value));
    return `@scope ([data-density="${density}"]) to ([data-density]) {\n${declarationBlock(aliasSelector, changed).split('\n').map(line => '  ' + line).join('\n')}\n}`;
  });
  return [
    '/* Generated from the Alma Foundation Profiles. */',
    ...[...overridesByProfile].map(([profile, declarations]) => declarationBlock(`[data-alma-foundation-profile="${profile}"]`, declarations)),
    // Explicit density scopes keep priority over the default alias bindings.
    declarationBlock(aliasSelector, aliases),
    ...densityAliases,
  ].join('\n\n') + '\n';
}
