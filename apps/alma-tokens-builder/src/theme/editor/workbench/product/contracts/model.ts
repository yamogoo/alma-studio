import type { ImageContent } from '../../../imageAsset';
import type { Condition } from './binding';
export type { Condition } from './binding';

// JSON contracts. IDs, unlike display labels and API names, never change on rename.
export type Value = string | number | boolean;
export type Values = Record<string, Value>;
export type Assignment = Value | { token: string };
export type Result = Assignment | { ref: string };
export type Overrides = Record<string, Assignment>;
export interface Domain {
  range?: { min: number; max: number; unit: string };
  choices: Value[];
  dimension?: boolean;
  description?: string;
}
export interface Axis extends Domain { recipeLocked?: boolean; initial?: Assignment; display?: string }
export interface CatalogEntry {
  name: string;
  group: string;
  axes: Record<string, Axis>;
  outlets: Record<string, string[]>; // anatomy, using catalog IDs
  required: string[];
}
export type Catalog = Record<string, CatalogEntry>;
export interface Context {
  surfaceMaterials?: import('@alma-tokens/tokens/materials').MaterialConfig;
  catalog: Catalog;
  dimensions: Record<string, number>;
  variants: Record<string, { name: string; component: string; axes: Group }>;
  density?: string;
  appearance?: string;
  colorMode?: 'light' | 'dark';
}
export interface Branch { id: string; if: Condition; then: Result }
export interface Formula { branches: Branch[]; else: Result }
export interface Facet extends Axis {
  name: string;
  label?: string;
  target?: string;
  compute?: Formula;
  state?: boolean;
  /** Native interaction state of this part, before applying the component's bindings. */
  interactionPart?: string;
}
export interface Binding {
  source: string;
  map?: { from: Value; to: Value }[];
  fallback?: Value;
}
export type Group = Record<string, Value[]>;
export interface Policy {
  component: string;
  when?: Condition;
  variants: 'all' | Group[];
  named?: string[];
  preferred?: Values;
}
export interface Slot {
  id: string;
  name?: string;
  owner: string;
  outlet: string;
  min: number;
  max: number;
  when?: Condition;
  accept: Policy[];
  fallback: string[];
  content?: string[];
}
export interface Item {
  id: string;
  component: string;
  label?: string;
  glyph?: string;
  image?: ImageContent;
  search?: boolean;
  props?: Values;
  slots?: Record<string, Item[]>;
}
export interface Part extends Omit<Item, 'props' | 'slots'> {
  name: string;
  when?: Condition;
}
export interface Definition {
  id: string;
  name: string;
  parts: Part[];
  facets: Record<string, Facet>;
  slots: Slot[];
  bindings: Record<string, Binding>;
  /** Sparse per-facet exceptions. Missing rows continue to use the ordinary target owner. */
  variantOverrides?: Record<string, Required<Pick<Binding, 'source' | 'map'>>>;
  locks: Record<string, 'value' | 'binding'>;
  events: Record<string, { part: string; on: 'click' }>;
  host?: { input: string; hasValue?: string; description: string };
}
export interface Layer {
  definitions: Record<string, Definition>;
  overrides: Record<string, Overrides>;
  defaults: Record<string, Overrides>;
}
export interface Product extends Layer {
  schemaVersion: 1;
  base: { id: string; revision: string };
  extends?: Layer & { id: string; revision: string };
}
export interface Call {
  props?: Values;
  state?: Values;
  slots?: Record<string, Item[]>;
  children?: Record<string, Pick<Call, 'state' | 'children'>>;
}
export interface Diagnostic {
  code: string;
  address: string;
  reason: string;
  chain: string[];
  fix: string;
  warning?: boolean;
}
export interface Trace {
  value: Value;
  source: 'Inherited' | 'Local' | 'Exposed' | 'Bound' | 'Computed' | 'Caller' | 'State';
  chain: string[];
  branch?: string;
  inherited?: Assignment;
  inheritedFrom?: string[];
}
export interface Node {
  material?: ReturnType<typeof import('../../../materials').partMaterials>;
  id: string;
  path: string;
  component: string;
  label?: string;
  glyph?: string;
  image?: ImageContent;
  search?: boolean;
  props: Values;
  slots: Record<string, Node[]>;
  event?: string;
  scope: string;
}
export interface Instance {
  id: string;
  path: string;
  values: Values;
  traces: Record<string, Trace>;
  active: Record<string, boolean>;
  roots: Node[];
  children: Record<string, Instance>;
  issues: Diagnostic[];
}
export const core = { id: '@alma-tokens/ds-vue', revision: '1.0.0' };
export const emptyProduct = (): Product => ({
  schemaVersion: 1, base: { ...core }, definitions: {}, overrides: {}, defaults: {},
});
export const definition = (id: string, name: string, parts: Part[] = []): Definition => ({
  id, name, parts, facets: {}, slots: [], bindings: {}, locks: {}, events: {},
});
export const copy = <T>(source: T): T => JSON.parse(JSON.stringify(source));
export const validId = (id: string) => typeof id === 'string' && /^[a-z0-9_-]+$/i.test(id) && !(id in Object.prototype);
export const get = <T>(obj: Record<string, T> | undefined, id: string) =>
  obj && Object.hasOwn(obj, id) ? obj[id] : undefined;
export const address = (part: string, key: string) => part + '.' + key;
export const exposed = (def: Definition, target: string) =>
  Object.keys(def.facets).find(key => def.facets[key].target === target);
export const accepts = (axis: Domain | undefined, value: unknown): value is Value =>
  !!axis && (axis.range ? typeof value === 'number' && value >= axis.range.min && value <= axis.range.max :
    axis.choices.includes(value as Value) || (!!axis.dimension && typeof value === 'number' && Number.isFinite(value) && value >= 0));
export const compatible = (source: Domain, target: Domain) =>
  (!source.range || !!target.range && source.range.min >= target.range.min && source.range.max <= target.range.max) &&
  (!source.dimension || !!target.dimension) && source.choices.every(v => accepts(target, v));
export const isPublic = (facet: Facet) => !facet.compute && !facet.state;
export const publicAxes = (def: Definition): Record<string, Facet> =>
  Object.fromEntries(Object.entries(def.facets).filter(([, f]) => isPublic(f)));
export const mergeLayer = (p: Product): Layer => {
  function join(key: 'overrides' | 'defaults') {
    const result = { ...p.extends?.[key] };
    for (const [id, patch] of Object.entries(p[key])) result[id] = { ...get(result, id), ...patch };
    return result;
  }
  return { definitions: { ...p.extends?.definitions, ...p.definitions }, defaults: join('defaults'), overrides: join('overrides') };
};
export const axesFor = (layer: Layer, ctx: Context, component: string): Record<string, Axis> => {
  const def = get(layer.definitions, component);
  return def ? publicAxes(def) : get(ctx.catalog, component)?.axes ?? {};
};
export function sources(def: Definition, layer: Layer, ctx: Context): Record<string, Axis> {
  const result: Record<string, Axis> = Object.fromEntries(Object.entries(def.facets).map(([key, f]) =>
    [key, { ...f, display: f.name }]));
  for (const part of def.parts) {
    for (const [key, axis] of Object.entries(axesFor(layer, ctx, part.component))) {
      const name = get(layer.definitions, part.component)?.facets[key]?.name ?? key;
      result[address(part.id, key)] = { ...axis, display: address(part.name, name) };
    }
  }
  for (const slot of def.slots) result['slot.' + slot.id] = { choices: [false, true], display: 'Supplied · ' + (slot.name ?? slot.outlet) };
  return result;
}
export const slotIcons = ['check', 'arrow-right', 'arrow-down', 'arrow-up', 'close', 'delete', 'eye', 'eye-off', 'help',
  'play', 'reset', 'moon', 'sun', 'menu', 'shuffle', 'lamp', 'function', 'console', 'drag-handle'] as const;
export const glyphs = ['search', ...slotIcons];
