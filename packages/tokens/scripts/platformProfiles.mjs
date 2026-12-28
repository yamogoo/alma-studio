import { createTypographyConfig, generateTypography } from '@alma-tokens/typography';
import { cardPadding, viewSpacing, controlProfile, controlCalibration, densityReference } from '@alma-tokens/core-tokens/product';
import { getAlmaFoundationProfile, generateAlmaFoundations, migrateAlmaSizingReference } from '@alma-tokens/foundations';
import { declarationBlock, scopeDeclarations } from '@alma-tokens/core-tokens/css-scopes';
import { readProfile } from './runtimeProfile.mjs';

/** Generate only compatible geometry foundations and their shared dependent aliases.
 * The specialized profiles have their own vocabulary and are supplied by consumers. */
export function buildPlatformProfiles(runtime) {
  const blocks = readProfile(runtime);
  const base = new Map([...blocks.get(':root'), ...blocks.get(':root, [data-density="default"]')]);
  const overridesByProfile = new Map();
  for (const platform of ['web', 'desktop', 'mobile', 'hmi']) {
    const foundations = generateAlmaFoundations({ platform, spacingBase: 1, sizingBase: 1, radiusBase: 8, strokeBase: 1, elevation: 'medium' });
    const declarations = new Map();
    for (const token of foundations) {
      const [module, ...parts] = token.name.split('/');
      if (!['sizing', 'spacing', 'container', 'breakpoint', 'radius', 'strokeWidth'].includes(module)) continue;
      const name = `--alma-sizing-${module === 'sizing' ? 'size' : module.toLowerCase()}-${parts.join('-').toLowerCase()}`;
      if (base.has(name) || module === 'sizing') declarations.set(name, `${token.value}px`);
    }
    // Add missing logical slots only to opted-in profiles. Never reinterpret
    // the legacy uniform padding or override an authored alias.
    const bindSpacing = (slot, reference) => {
      const name = '--alma-sizing-archetype-' + slot;
      const source = '--alma-sizing-' + reference.replace('/', '-');
      if (!base.has(name) && declarations.has(source)) declarations.set(name, `var(${source})`);
    };
    if (platform === 'desktop' || platform === 'web') {
      for (const [size, fields] of Object.entries(cardPadding)) {
        for (const [field, ref] of Object.entries(fields)) bindSpacing(`card-${size}-${field.toLowerCase()}`, ref);
      }
    }
    const spacing = foundations.filter(row => row.name.startsWith('spacing/'))
      .map(row => ({name: row.name, value: Number(row.value)}));
    for (const [size, ref] of Object.entries(viewSpacing(spacing, 1))) {
      for (const field of ['inset', 'gap']) bindSpacing(`view-${size}-${field}`, ref);
    }
    // The unscoped Vue theme keeps its historical typography. Explicit profiles
    // opt in to the same Alma calibration as a new project.
    const type = createTypographyConfig('alma', { baseSize: controlProfile[platform].baseSize });
    for (const row of generateTypography(type)) {
      for (const key of ['fontSize', 'lineHeight', 'letterSpacing', 'fontWeight', 'fontFamily']) {
        const name = '--alma-typography-' + row.id + '-' + key.toLowerCase();
        const value = key === 'fontFamily' ? JSON.stringify(row[key]) : key === 'fontWeight' ? String(row[key]) : row[key] + 'px';
        declarations.set(name, value);
      }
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
  function calibrate(profile, target, shift) {
    if (!controlProfile[profile]) return;
    const modules = getAlmaFoundationProfile(profile).modules;
    const owners = controlCalibration(profile === 'mobile' ? 'ios' : profile);
    for (const [owner, sizes] of Object.entries(owners)) {
      for (const [size, fields] of Object.entries(sizes)) {
        for (const [field, reference] of Object.entries(fields)) {
          if (owner === 'item' && !['height','radius'].includes(field)) continue;
          const name = `--alma-sizing-archetype-${owner === 'item' ? 'listitem' : owner}-${size}-${field.toLowerCase()}`;
          // XL is a Control calibration even when the standalone Vue sheet has only minWidth.
          if (!base.has(name) && !(owner === 'control' && size === 'xl')) continue;
          const migrated = migrateAlmaSizingReference(reference, profile);
          const family = migrated.split('/')[0];
          const max = Math.max(...modules[family].map(path => Number(path.split('/')[1])).filter(Number.isFinite));
          const step = densityReference(migrated,shift,{[family]:max}).split('/')[1];
          target.set(name, `var(--alma-sizing-${family === 'sizing' ? 'size' : family}-${step})`);
        }
      }
    }
  }
  for (const [profile, map] of profileCorrections) calibrate(profile, map, 0);
  const nested = [];
  const densityAliases = ['compact', 'comfortable'].flatMap(density => {
    const context = new Map([...base, ...blocks.get(`[data-density="${density}"]`)]);
    const scoped = scopeDeclarations(context, new Map(), primitiveNames);
    const changed = new Map([...scoped].filter(([name, value]) => aliases.has(name) && aliases.get(name) !== value));
    const scopedBlocks=[declarationBlock(aliasSelector,changed)],explicitBlocks=[];
    for(const [profile,defaults]of profileCorrections){
      const corrections=new Map([...translatedAliases(changed,profile)].filter(([name,value])=>changed.get(name)!==value||defaults.has(name)));
      calibrate(profile, corrections, density === 'compact' ? -1 : 1);
      if(!corrections.size)continue;
      const selector=`[data-alma-foundation-profile="${profile}"]`;
      nested.push(`@scope (${selector}) to ([data-alma-foundation-profile]) {
${declarationBlock('[data-density="' + density + '"]', corrections)}
}`);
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
    ...nested,
    ...Object.keys(controlProfile).map(profile => {
      const selector = `[data-alma-foundation-profile="${profile}"]`;
      return `@scope (${selector}) to ([data-alma-foundation-profile]) {
${declarationBlock('[data-density="default"]', profileCorrections.get(profile))}
}`;
    }),
  ].join('\n\n') + '\n';
}
