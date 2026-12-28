import {validateChoices, selectTone} from './decisions.js';
import { generatedColorAtStep } from './engine.js';
import type {ColorScaleDistribution} from '../../types.js';
type ScaleProfile = typeof colorAlgorithms[number];

export const colorAlgorithms = ['oklch', 'hct', 'linear', 'perceptual', 'material'] as const;
export const colorEngineVersion = '1.0.0';
export interface ColorSeed {
  distribution?: ColorScaleDistribution;
  name: string;
  hex: string;
  algorithm: ScaleProfile;
  samples?: Record<number,string>;
}
export interface ColorStop {
  step: number;
  hex: string;
  sourceRef: string;
  alphaByte: number;
  variable: string;
  alphaVariable: string;
}
export interface ColorManifest {
  schemaVersion: 1;
  engineVersion: string;
  gamut: 'srgb';
  /** Optional compiler decisions, absent for pinned references and older v1 exports. */
  choices?: {variable:string; role:string; from:number; minimum:number; preflight?:number;
    underlay:number; layers:[step:number,alpha:number][]}[];
  prefix: string;
  seeds: Record<string,ColorSeed>;
  roles: Record<string,{seedId: string; stops: ColorStop[]}>;
}
export interface ColorChange { hex: string; seedId?: string; algorithm?: ScaleProfile }
export type ColorPatch = Record<string, string | ColorChange | null>;
export interface ColorScale { solid: Record<number,string>; alpha: Record<number,string> }
export interface ColorTarget {
  style: {
    getPropertyValue(key: string): string;
    getPropertyPriority(key: string): string;
    setProperty(key: string, value: string, priority?: string): void;
    removeProperty(key: string): string;
  };
  hasAttribute(name: string): boolean;
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
}
const validHex = (hex: string) => typeof hex === 'string' && /^#[\da-f]{6}$/i.test(hex);
const alphaHex = (hex: string, byte: number) => hex + byte.toString(16).padStart(2, '0').toUpperCase();
export function validateColorManifest(m: ColorManifest) {
  if (m.schemaVersion !== 1 || m.engineVersion !== colorEngineVersion || m.gamut !== 'srgb' || !/^[\w-]+$/.test(m.prefix))
    throw Error('Unsupported color manifest');
  const variables = new Set<string>();
  for (const seed of Object.values(m.seeds)) {
    if (seed.distribution) generatedColorAtStep({...seed,id:'seed',role:'seed'},seed.algorithm,500);
    if (!validHex(seed.hex) || !colorAlgorithms.includes(seed.algorithm) || !Object.values(seed.samples ?? {}).every(validHex))
      throw Error('Invalid color seed');
  }
  for (const [name, role] of Object.entries(m.roles)) {
    if (!Object.hasOwn(m.seeds,role.seedId) || !role.stops.length) throw Error('Invalid role ' + name);
    let previous = -1;
    for (const stop of role.stops) {
      if (!Number.isInteger(stop.step) || stop.step <= previous || stop.step > 1000 || !validHex(stop.hex) ||
        !Number.isInteger(stop.alphaByte) || stop.alphaByte < 0 || stop.alphaByte > 255) throw Error('Invalid color stop');
      previous = stop.step;
      for (const key of [stop.variable, stop.alphaVariable]) {
        if (!/^--[\w-]+$/.test(key) || !key.startsWith('--' + m.prefix + '-color-') || variables.has(key)) throw Error('Invalid color variable ' + key);
        variables.add(key);
      }
    }
  }
  validateChoices(m,variables);
}

// DOM is optional. Each target owns only its inline delta and scope marker.
export function createColorRuntime(options: { manifest: ColorManifest; target?: ColorTarget }) {
  const manifest = structuredClone(options.manifest);
  validateColorManifest(manifest);
  const marker = 'data-' + manifest.prefix + '-colors';
  const cache = new Map<string,ColorScale>();
  // Role patches retain the authored seed hex for serialization and validation.
  let changes = new Map<string,ColorChange>();
  let seedChanges = new Map<string,string>();
  const listeners = new Set<(roles: readonly string[]) => void>();
  const targets = new Map<ColorTarget, { marked: boolean; original: Map<string,[string,string]> }>();
  let destroyed = false;
  function check() { if (destroyed) throw Error('Color runtime destroyed'); }
  function role(id: string) {
    check();
    if (!Object.hasOwn(manifest.roles,id)) throw Error('Unknown role ' + id);
    return manifest.roles[id]!;
  }
  function seed(id: string) {
    if (!Object.hasOwn(manifest.seeds,id)) throw Error('Unknown seed ' + id);
    return manifest.seeds[id]!;
  }
  function effective(id: string, roles = changes, seeds = seedChanges): ColorChange | undefined {
    const local = roles.get(id);
    if (local && local.seedId === undefined) return local;
    const seedId = local?.seedId ?? role(id).seedId;
    const hex = seeds.get(seedId);
    return hex ? { ...local, seedId, hex } : local;
  }
  function get(id: string) {
    const {seedId} = role(id);
    const value = effective(id) ?? { seedId, hex: seed(seedId).hex };
    return { ...value, algorithm: value.algorithm ?? seed(seedId).algorithm };
  }
  function scale(id: string, value?: ColorChange) {
    const {seedId, stops} = role(id);
    const key = JSON.stringify([id,value]);
    const hit = cache.get(key);
    if (hit) return hit;
    const result: ColorScale = { solid: {}, alpha: {} };
    const original = seed(seedId);
    const algorithm = value?.algorithm ?? original.algorithm;
    const hex = value?.hex ?? original.hex;
    const selected = value?.seedId ? seed(value.seedId) : undefined;
    const source = {id, name:id, role:id, hex, distribution:(selected ?? original).distribution};
    for (const stop of stops) {
      const sample = selected?.algorithm === algorithm ? selected.samples?.[stop.step] : undefined;
      result.solid[stop.step] = value ? sample ?? generatedColorAtStep(source,algorithm,stop.step) : stop.hex;
      result.alpha[stop.step] = alphaHex(hex,stop.alphaByte);
    }
    if (cache.size >= 64) cache.delete(cache.keys().next().value!);
    cache.set(key,result);
    return result;
  }
  function write(target: ColorTarget, patch: Map<string,string | undefined>) {
    const { original } = targets.get(target)!;
    const style = target.style;
    for (const [key,value] of patch) {
      if (value === undefined) {
        const saved = original.get(key);
        if (!saved) continue;
        if (saved[0]) style.setProperty(key,...saved);
        else style.removeProperty(key);
        original.delete(key);
      } else {
        if (!original.has(key)) original.set(key,[style.getPropertyValue(key),style.getPropertyPriority(key)]);
        style.setProperty(key,value);
      }
    }
  }
  function delta(id: string, next: ColorChange | undefined, prev: ColorChange | undefined, patch: Map<string,string | undefined>) {
    const before = prev && scale(id,prev);
    const after = next && scale(id,next);
    for (const {step, variable, alphaVariable} of role(id).stops) {
      if (before?.solid[step] !== after?.solid[step]) patch.set(variable,after?.solid[step]);
      if (before?.alpha[step] !== after?.alpha[step]) patch.set(alphaVariable,after?.alpha[step]);
    }
  }
  function decisions(id:string, next:ColorChange|undefined, prev:ColorChange|undefined, patch:Map<string,string|undefined>){
    for(const choice of manifest.choices??[]){
      if(choice.role!==id)continue;
      const selected=(value:ColorChange|undefined)=>{
        if(!value)return;
        const step=selectTone(choice,scale(id,value).solid);
        if(step===undefined)throw Error('No passing tone for '+choice.variable+' at '+choice.minimum+':1');
        return 'var('+role(id).stops.find(stop=>stop.step===step)!.variable+')';
      };
      const value=selected(next);
      if(value!==selected(prev))patch.set(choice.variable,value);
    }
  }
  function attach(target: ColorTarget) {
    check();
    if (targets.has(target)) return;
    const patch = new Map<string,string | undefined>();
    for (const id of Object.keys(manifest.roles)) {
      const value = effective(id);
      if (value) { delta(id,value,undefined,patch); decisions(id,value,undefined,patch); }
    }
    targets.set(target,{marked:target.hasAttribute(marker),original:new Map()});
    if (!target.hasAttribute(marker)) target.setAttribute(marker,'');
    write(target,patch);
  }
  function detach(target: ColorTarget) {
    const record = targets.get(target);
    if (!record) return;
    write(target,new Map([...record.original.keys()].map(key => [key,undefined])));
    if (!record.marked) target.removeAttribute(marker);
    targets.delete(target);
  }
  function apply(values: ColorPatch, seeds: Record<string,string | null>) {
    check();
    const roles = new Map(changes);
    const overrides = new Map(seedChanges);
    const candidates = new Set<string>();
    const patch = new Map<string,string | undefined>();
    for (const [id,input] of Object.entries(values)) {
      role(id);
      const value = typeof input === 'string' ? {hex:input} : input;
      let next: ColorChange | undefined;
      if (value !== null) {
        if (!value || !validHex(value.hex) || value.algorithm !== undefined && !colorAlgorithms.includes(value.algorithm))
          throw Error('Invalid color or algorithm for ' + id);
        const hex = value.hex.toUpperCase();
        if (value.seedId !== undefined && seed(value.seedId).hex.toUpperCase() !== hex) throw Error('Seed mismatch');
        next = {hex, ...value.seedId && {seedId:value.seedId}, ...value.algorithm && {algorithm:value.algorithm}};
      }
      if (next) roles.set(id,next);
      else roles.delete(id);
      candidates.add(id);
    }
    const touched = new Set<string>();
    for (const [id,hex] of Object.entries(seeds)) {
      const original = seed(id);
      if (hex !== null && !validHex(hex)) throw Error('Invalid seed color for ' + id);
      if (hex === null || hex.toUpperCase() === original.hex.toUpperCase()) overrides.delete(id);
      else overrides.set(id,hex.toUpperCase());
      if (overrides.get(id) !== seedChanges.get(id)) touched.add(id);
    }
    if (touched.size) {
      for (const [id,entry] of Object.entries(manifest.roles)) {
        const local = roles.get(id);
        const binding = local ? local.seedId : entry.seedId;
        if (binding !== undefined && touched.has(binding)) candidates.add(id);
      }
    }
    const batch: string[] = [];
    for (const id of candidates) {
      const prev = effective(id);
      const next = effective(id,roles,overrides);
      if (prev?.hex === next?.hex && prev?.algorithm === next?.algorithm && prev?.seedId === next?.seedId) continue;
      delta(id,next,prev,patch);
      decisions(id,next,prev,patch);
      batch.push(id);
    }
    for (const target of targets.keys()) write(target,patch);
    changes = roles;
    seedChanges = overrides;
    if (batch.length) for (const listener of listeners) listener([...batch]);
  }
  const update = (values: ColorPatch) => apply(values,{});
  const updateSeeds = (values: Record<string,string | null>) => apply({},values);
  const clear = (map: ReadonlyMap<string,unknown>) => Object.fromEntries([...map.keys()].map(id => [id,null]));
  if (options.target) attach(options.target);
  return {
    get, update, attach, detach, updateSeeds,
    getSeedChanges: (): Record<string,string> => Object.fromEntries(seedChanges),
    setSeed(id: string, hex: string) {
      if (!validHex(hex)) throw Error('Invalid seed color for ' + id);
      updateSeeds({[id]:hex});
    },
    resetSeed: (id: string) => updateSeeds({[id]:null}),
    getScale: (id: string) => structuredClone(scale(id,effective(id))),
    getChanges: (): Record<string,ColorChange> => structuredClone(Object.fromEntries(changes)),
    set: (id: string, hex: string, options?: {algorithm?: ScaleProfile}) => update({[id]:{hex,algorithm:options?.algorithm}}),
    setRoleSeed: (id: string, seedId: string, options?: {algorithm?: ScaleProfile}) =>
      update({[id]:{seedId,hex:seed(seedId).hex,algorithm:options?.algorithm}}),
    reset: (id: string) => update({[id]:null}),
    resetAll: () => apply(clear(changes),clear(seedChanges)),
    subscribe(listener: (roles: readonly string[]) => void) {
      check();
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    destroy() {
      for (const target of targets.keys()) detach(target);
      cache.clear(); changes.clear(); seedChanges.clear(); listeners.clear(); destroyed = true;
    },
  };
}
export type ColorRuntime = ReturnType<typeof createColorRuntime>;
