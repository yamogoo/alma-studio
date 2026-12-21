import { generateAlmaFoundations, migrateAlmaSizingReference } from '@alma-tokens/foundations';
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
      if (base.has(name) || module === 'sizing') declarations.set(name, `${token.value}px`);
    }
    overridesByProfile.set(platform, declarations);
  }
  // The bundled Vue profile is calibrated on desktop-modern-ide.
  const primitiveNames = new Set([...overridesByProfile.values()].flatMap(map => [...map.keys()]).filter(name => base.has(name)));
  overridesByProfile.set('desktop-modern-ide', new Map([...primitiveNames].map(name => [name, base.get(name)])));
  const aliases = scopeDeclarations(base, new Map(), primitiveNames);
  for (const name of primitiveNames) aliases.delete(name);
  const selectors = [...overridesByProfile.keys()].map(profile => `[data-alma-foundation-profile="${profile}"]`);
  const aliasSelector = `:where(${selectors.join(', ')})`;
  // Shared Vue recipes were calibrated on desktop. Follow the same physical
  // Foundation slot in each profile even when its index shifted differently.
  function translatedAliases(values, profile) {
    return new Map([...values].map(([name, value]) => [name, value.replace(/--alma-sizing-size-(\d+)(?!\d)/g, (reference, number) => {
      const desktopSlot = Number(number);
      if (desktopSlot === 3) return reference;
      const previousSlot = desktopSlot > 3 ? desktopSlot - 1 : desktopSlot;
      const path = migrateAlmaSizingReference(`sizing/${previousSlot}`, profile);
      return `--alma-sizing-size-${path.split('/')[1]}`;
    })]));
  }
  const profileCorrections=new Map([...overridesByProfile.keys()].map(profile=>[
    profile,new Map([...translatedAliases(aliases,profile)].filter(([name,value])=>aliases.get(name)!==value)),
  ]));
  // Explicit platform profiles retain their native control heights. The
  // intermediate desktop default is not a numbered Foundation sizing slot.
  for (const profile of ['web', 'desktop', 'mobile', 'hmi']) {
    const corrections = profileCorrections.get(profile);
    for (const key of ['height', 'minheight']) {
      const name = '--alma-sizing-archetype-control-md-' + key;
      if (aliases.get(name) !== 'var(--alma-sizing-size-control)') continue;
      corrections.set(name, translatedAliases(new Map([[name, 'var(--alma-sizing-size-7)']]), profile).get(name));
    }
  }
  const densityAliases = ['compact', 'comfortable'].flatMap(density => {
    const context = new Map([...base, ...blocks.get(`[data-density="${density}"]`)]);
    const scoped = scopeDeclarations(context, new Map(), primitiveNames);
    const changed = new Map([...scoped].filter(([name, value]) => aliases.has(name) && aliases.get(name) !== value));
    const scopedBlocks=[declarationBlock(aliasSelector,changed)],explicitBlocks=[];
    for(const [profile,defaults]of profileCorrections){
      const corrections=new Map([...translatedAliases(changed,profile)].filter(([name,value])=>changed.get(name)!==value||defaults.has(name)));
      if(!corrections.size)continue;
      const selector=`[data-alma-foundation-profile="${profile}"]`;
      scopedBlocks.push(declarationBlock(selector,corrections));
      explicitBlocks.push(declarationBlock(`${selector}[data-density="${density}"]`,corrections));
    }
    return [
      `@scope ([data-density="${density}"]) to ([data-density]) {\n${scopedBlocks.join('\n').split('\n').map(line=>'  '+line).join('\n')}\n}`,
      ...explicitBlocks,
    ];
  });
  return [
    '/* Generated from the Alma Foundation Profiles. */',
    ...[...overridesByProfile].map(([profile, declarations]) => declarationBlock(`[data-alma-foundation-profile="${profile}"]`, declarations)),
    // Explicit density scopes keep priority over the default alias bindings.
    declarationBlock(aliasSelector, aliases),
    ...[...profileCorrections].filter(([,values])=>values.size).map(([profile,values])=>declarationBlock(`[data-alma-foundation-profile="${profile}"]`,values)),
    ...densityAliases,
  ].join('\n\n') + '\n';
}
