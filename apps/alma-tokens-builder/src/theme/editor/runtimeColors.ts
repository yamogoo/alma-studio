import { colorEngineVersion, foundationAlpha, validateColorManifest, type ColorManifest, type ColorChange } from '@alma-tokens/colors';
import { colorPrimitiveName, generateColors, generateColorRoles, type ThemeBuilderConfig } from './domain';
import { colorScaleTokens } from './dtcg/registry';
import { publicName, segment } from './dtcg/naming';
import { declarationBlock } from '@alma-tokens/core-tokens/css-scopes';
import { publicCssName } from '@alma-tokens/core-tokens/public-naming';
import { transferPaletteRole } from './paletteRoleEdit';

type Colors = ThemeBuilderConfig['colors'];
const family = (name: string) => name.slice(0,name.lastIndexOf('/'));

export function colorManifest(colors: Colors, prefix: string, selected?: Map<string,string>): ColorManifest {
  prefix = segment(prefix,'colors');
  const primitives = generateColors(colors);
  const roles = generateColorRoles(colors,primitives);
  const byFamily = new Map<string,Colors['sources'][number]>();
  const seeds: ColorManifest['seeds'] = Object.create(null);
  for (const source of colors.sources) {
    if (!/^#[a-f0-9]{6}$/i.test(source.hex)) continue;
    const name = colorPrimitiveName(source.name);
    // generateColors uses the first definition of a shared palette.
    if (!byFamily.has(name)) byFamily.set(name,source);
    const samples = colors.recovery ? primitives.filter(p => colorPrimitiveName(family(p.name)) === name) : [];
    seeds[source.id] = { name:source.name, hex:source.hex, algorithm:byFamily.get(name)!.algorithm ?? colors.profile,
      ...colors.recovery && { samples:Object.fromEntries(samples.map(t => [t.step,t.hex])) } };
  }
  const manifest: ColorManifest = {schemaVersion:1,engineVersion:colorEngineVersion,gamut:'srgb',prefix,seeds,roles:Object.create(null)};
  const tokens = colorScaleTokens([],roles);
  for (const [i,token] of roles.entries()) {
    const meta = tokens[i].metadata;
    if (selected && !selected.has(meta.id)) continue;
    const source = byFamily.get(colorPrimitiveName(family(token.sourceRef)));
    if (!source) throw Error('Missing palette for ' + token.sourceRef);
    const id = family(token.name);
    const role = manifest.roles[id] ??= { seedId:source.id, stops:[] };
    if (token.step === 500) role.seedId = source.id;
    const variable = publicCssName(publicName(meta,{prefix}));
    role.stops.push({step:token.step, hex:token.hex, sourceRef:token.sourceRef, variable,
      alphaVariable:variable.replace('--'+prefix+'-color-role-', '--'+prefix+'-color-alpha-'), alphaByte:foundationAlpha(token.step)});
  }
  for (const role of Object.values(manifest.roles)) role.stops.sort((a,b) => a.step-b.step);
  validateColorManifest(manifest);
  return manifest;
}

export function alphaDeclarations(manifest: ColorManifest) {
  const alpha = new Map<string,string>();
  for (const {seedId,stops} of Object.values(manifest.roles)) {
    for (const stop of stops) alpha.set(stop.alphaVariable,manifest.seeds[seedId].hex + stop.alphaByte.toString(16).padStart(2,'0'));
  }
  return alpha.size ? declarationBlock(':root',alpha,manifest.prefix)+'\n' : '';
}

// Build a draft first. A rejected batch must never partially edit Foundation.
export function applyColorChanges(config: ThemeBuilderConfig, manifest: ColorManifest, changes: Record<string,ColorChange>) {
  const draft = { ...config, colors:JSON.parse(JSON.stringify(config.colors)) as Colors };
  for (const [role,change] of Object.entries(changes)) {
    const original = manifest.seeds[manifest.roles[role].seedId];
    const algorithm = change.algorithm ?? original.algorithm;
    let source = draft.colors.sources.find(s => s.id === change.seedId && (s.algorithm ?? draft.colors.profile) === algorithm);
    if (!source) {
      const existing = draft.colors.sources.find(s => s.id === manifest.roles[role].seedId);
      const unique = existing && !draft.colors.recovery && draft.colors.sources.filter(s => colorPrimitiveName(s.name) === colorPrimitiveName(existing.name)).length === 1;
      if (unique && !change.seedId && !Object.values(changes).some(c => c.seedId === existing.id)) {
        existing.hex = change.hex;
        if (algorithm === draft.colors.profile) delete existing.algorithm;
        else existing.algorithm = algorithm;
        continue;
      }
      const base = role.replaceAll('/','-') + '-seed';
      let name = base;
      for (let i=2; draft.colors.sources.some(s => colorPrimitiveName(s.name) === name || s.id === name); i++) name = base + '-' + i;
      source = {id:name, name, role:'none', hex:change.hex, ...algorithm!==draft.colors.profile && {algorithm}};
      draft.colors.sources.push(source);
    }
    transferPaletteRole(draft,source.id,role);
  }
  return draft.colors;
}
