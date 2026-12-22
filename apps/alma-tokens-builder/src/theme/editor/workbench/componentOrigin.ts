import { compositions } from '@alma-tokens/tokens/compositions';
import api from 'virtual:alma-component-api';
import type { CatalogId } from './catalog/entries';
import { entries } from './product/brand';
import { get, type Definition, type Layer, type Product } from './product/contracts/model';
import { kitId } from './product/contracts/publication';
import { kitEntries } from './kitComposition';

export const originFilters = ['All', 'Source', 'Alias', 'Derived', 'Composite'] as const;
export type OriginFilter = typeof originFilters[number];
export type OriginTarget = { kit: CatalogId } | { definition: string; pinned?: boolean };
export interface ComponentOrigin {
  kind: 'Source' | 'Alias' | 'Derived';
  composite: boolean;
  structure: ('Layout' | 'Composite' | 'Pattern' | 'Template' | 'Primitive')[];
  overrides: number;
  chain: string[];
  source?: OriginTarget;
}

export function matchesOrigin(origin: ComponentOrigin, filter: OriginFilter) {
  return filter === 'All' || filter === origin.kind || filter === 'Composite' && origin.composite;
}

function changes(local?: object, base?: object) {
  const a = Object.entries(local ?? {});
  const b = Object.entries(base ?? {});
  const other = new Map(b);
  return a.filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(other.get(key))).length +
    b.filter(([key]) => !Object.hasOwn(local ?? {}, key)).length;
}

function overrides(d: Definition, layer: Layer, parent?: Definition, parentLayer?: Layer) {
  let count = (d.motion?.length ?? 0) + changes(layer.overrides[d.id], parent && parentLayer?.overrides[parent.id]);
  if (!parent && d.parts.length > 1) return count + Object.values(d.variantOverrides ?? {}).reduce((n,b) => n + b.map.length, 0);
  for (const key of ['facets', 'bindings', 'projections', 'locks', 'variantOverrides', 'events'] as const)
    count += changes(d[key], parent?.[key]);
  for (const key of ['privateProps', 'directProps'] as const) {
    const local = new Set(d[key]), inherited = new Set(parent?.[key]);
    for (const address of new Set([...local, ...inherited]))
      if (local.has(address) !== inherited.has(address)) count++;
  }
  return count;
}

// Read through the current merged layer. Traverse only the owning root, never
// candidate children in a slot policy or keyword aliases used for search.
export function componentOrigin(target: OriginTarget, product: Product, layer: Layer,
  patches: Record<string, unknown> = {}, recipeOverrides = 0): ComponentOrigin {
  const chain: string[] = [];
  const seen = new Set<string>();
  let current: OriginTarget | undefined = target;
  let source: OriginTarget | undefined;
  const structure: ComponentOrigin['structure'] = [];
  let composite = false;
  let local = 0;
  while (current) {
    const first = !chain.length;
    const key: string = 'kit' in current ? 'kit/' + current.kit :
      (current.pinned ? 'base/' : 'product/') + current.definition;
    if (seen.has(key)) { chain.push('Circular reference'); source = undefined; break; }
    seen.add(key);
    let next: OriginTarget | undefined;
    if ('kit' in current) {
      const id = current.kit;
      const entry = entries.get(id);
      if (!entry) { chain.push('Missing · ' + id); source = undefined; break; }
      chain.push(entry.label);
      if (entry.group === 'Layout') structure.push('Layout');
      if (entry.group === 'Templates') structure.push('Template');
      const metadata = api[entry.name].structure;
      const patch = kitEntries(patches[id]);
      const children = [...Object.values(kitEntries(patch.parts)), ...Object.values(kitEntries(patch.slots))];
      composite ||= Object.hasOwn(compositions, id) || metadata.composite || children.some(child => Array.isArray(child) ? child.length > 0 : !!child);
      if (first) {
        local = metadata.overrides + recipeOverrides + Object.keys(product.overrides[kitId(id)] ?? {}).length;
      }
      if (metadata.parent) next = { kit: metadata.parent };
    } else {
      const { definition: id, pinned } = current;
      const owner = pinned ? product.extends : layer;
      const d = get(owner?.definitions, id);
      if (!owner || !d) { chain.push('Missing · ' + id); source = undefined; break; }
      chain.push((pinned ? product.base.id + ' / ' : '') + d.name);
      if (first && d.pattern) structure.push('Pattern');
      composite ||= d.parts.length > 1;
      const base = !pinned && get(product.extends?.definitions, id);
      const root = d.parts.find(part => part.id === 'root') ?? (d.parts.length === 1 ? d.parts[0] : undefined);
      const ref = d.inheritedApi ?? d.kitOwner ?? root?.component;
      const parent = base || (ref ? get(owner.definitions, ref) : undefined);
      // Only pinned definitions and inherited APIs copy their parent's fields.
      // A plain reference doesn't override everything absent from its own API.
      if (first) local = overrides(d, owner, base || (d.inheritedApi ? parent : undefined), base ? product.extends : owner);
      if (base) next = { definition: id, pinned: true };
      else if (parent) next = { definition: parent.id, pinned };
      else if (ref) next = { kit: ref as CatalogId };
    }
    if (first) source = next;
    current = next;
  }
  if (composite) structure.push('Composite');
  if (!structure.length) structure.push('Primitive');
  return { structure, kind: !source ? 'Source' : local ? 'Derived' : 'Alias', source, composite, overrides: local, chain };
}
