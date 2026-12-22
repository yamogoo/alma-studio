import { copy, definition, type Definition, type Part, type Product, type Slot } from './model';
import { part } from './examples';

export const layouts = ['container', 'stack', 'inline'] as const;
export function treeRows(d: Definition) {
  const rows: { part: Part; depth: number }[] = [];
  const visited = new Set<string>();
  const children = (s: Slot) => [...s.content ?? [], ...s.fallback];
  const nested = new Set(d.slots.flatMap(children));
  function visit(p: Part, depth: number) {
    if (visited.has(p.id)) return;
    visited.add(p.id);
    rows.push({ part: p, depth });
    for (const id of d.slots.filter(s => s.owner === p.id).flatMap(children)) {
      const child = d.parts.find(node => node.id === id);
      if (child) visit(child, depth + 1);
    }
  }
  for (const p of d.parts) if (!nested.has(p.id)) visit(p, 0);
  return rows;
}
const parent = (d: Definition, id: string) => d.slots.find(s => s.content?.includes(id) || s.fallback.includes(id));
function attach(slot: Slot, node: Part) {
  if (!slot.accept.some(rule => rule.component === node.component)) slot.accept.push({ component: node.component, variants: 'all' });
  slot.max = Math.max(slot.max, slot.fallback.length, slot.content?.length ?? 0);
}
function outlet(d: Definition, owner: string) {
  const existing = d.slots.find(s => s.owner === owner && s.outlet === 'default');
  if (existing) return existing;
  const slot: Slot = { owner, id: crypto.randomUUID(), outlet: 'default', min: 0, max: 1, content: [], fallback: [], accept: [] };
  d.slots.push(slot);
  return slot;
}
function siblings(slot: Slot, id: string) {
  return slot.content?.includes(id) ? slot.content : slot.fallback;
}
export function movePart(d: Definition, id: string, step: number) {
  const slot = parent(d, id);
  if (slot) {
    const list = siblings(slot, id);
    const pos = list.indexOf(id);
    if (list[pos + step]) list.splice(pos + step, 0, list.splice(pos, 1)[0]);
  } else {
    const pos = d.parts.findIndex(p => p.id === id);
    if (d.parts[pos + step]) d.parts.splice(pos + step, 0, d.parts.splice(pos, 1)[0]);
  }
}
export function nest(d: Definition, node: Part, owner: string) {
  const seen = new Set<string>();
  for (let id: string | undefined = owner; id; id = parent(d,id)?.owner) {
    if (id === node.id || seen.has(id)) throw Error('Cannot nest a part inside itself.');
    seen.add(id);
  }
  const previous = parent(d, node.id);
  if (previous) {
    const list = siblings(previous,node.id);
    list.splice(list.indexOf(node.id),1);
  }
  const slot = outlet(d,owner);
  (slot.content ?? slot.fallback).push(node.id);
  attach(slot,node);
}
export function wrap(d: Definition, id: string, component: typeof layouts[number]) {
  const wrapper = part(crypto.randomUUID(), component);
  wrapper.name = component[0].toUpperCase() + component.slice(1);
  const slot = parent(d,id);
  d.parts.splice(d.parts.findIndex(p => p.id === id), 0, wrapper);
  if (slot) {
    const list = siblings(slot,id);
    list[list.indexOf(id)] = wrapper.id;
    attach(slot,wrapper);
  }
  nest(d,d.parts.find(p => p.id === id)!,wrapper.id);
  return wrapper.id;
}
export function unwrap(d: Definition, id: string) {
  const owned = d.slots.filter(s => s.owner === id);
  const slot = owned[0];
  if (owned.length !== 1 || slot.name || slot.when || slot.outlet !== 'default' || (slot.content && slot.fallback.length))
    throw Error('Unwrap requires one private, unconditional content slot.');
  const children = slot.content ?? slot.fallback;
  if (!children.length) throw Error('Add content first.');
  const outer = parent(d,id);
  if (outer) {
    const list = siblings(outer,id);
    list.splice(list.indexOf(id),1,...children);
    for (const child of children) attach(outer,d.parts.find(p => p.id === child)!);
  }
  d.parts = d.parts.filter(p => p.id !== id);
  d.slots = d.slots.filter(s => s !== slot);
  return children[0];
}
export function duplicatePart(d: Definition, id: string, product: Product, ids = new Map<string,string>()) {
  function duplicate(key: string): Part {
    if (ids.has(key)) throw Error('Circular or repeated part ' + key);
    const node = copy(d.parts.find(p => p.id === key)!);
    ids.set(key,node.id = crypto.randomUUID());
    d.parts.push(node);
    for (const s of d.slots.filter(s => s.owner === key)) {
      d.slots.push({ ...copy(s), owner: node.id, name: undefined, id: crypto.randomUUID(),
        content: s.content?.map(child => duplicate(child).id), fallback: s.fallback.map(child => duplicate(child).id) });
    }
    return node;
  }
  const clone = duplicate(id);
  for (const bag of [d.bindings, d.variantOverrides, d.locks, product.overrides[d.id]]) {
    if (!bag) continue;
    for (const [key, value] of Object.entries(bag)) {
      const [owner, axis] = key.split('.');
      if (ids.has(owner)) Object.assign(bag, { [ids.get(owner)! + '.' + axis]: copy(value) });
    }
  }
  const outer = parent(d,id);
  if (outer) {
    const list = siblings(outer,id);
    list.splice(list.indexOf(id)+1,0,clone.id);
    attach(outer,clone);
  }
  return clone.id;
}

/** Extract a self-contained branch. The caller validates references before committing. */
export function extractPart(d: Definition, id: string, product: Product) {
  const root = d.parts.find(node => node.id === id)!;
  const outer = parent(d,id);
  const ids = new Set([id]);
  for (const key of ids) {
    for (const slot of d.slots.filter(s => s.owner === key)) {
      for (const child of [...slot.fallback, ...slot.content ?? []]) ids.add(child);
    }
  }
  if (ids.size === d.parts.length) throw Error('This selection already defines the entire component.');
  const child = definition(crypto.randomUUID(), root.name, d.parts.filter(p => ids.has(p.id)));
  child.slots = d.slots.filter(slot => ids.has(slot.owner));
  if (child.slots.some(slot => slot.name) || Object.values(d.events).some(event => ids.has(event.part)))
    throw Error('Move public slots and events outside the selection before extracting it.');
  const belongs = (target: string) => ids.has(target.split('.')[0]);
  if ([d.bindings, d.variantOverrides, d.locks, product.overrides[d.id]].some(bag => Object.keys(bag ?? {}).some(belongs))
      || Object.values(d.facets).some(f => f.target && belongs(f.target)))
    throw Error('Detach bindings, exposed properties and overrides before extracting this branch.');
  const ref = { ...part(id, child.id), name: root.name, when: root.when };
  delete root.when;
  d.parts = d.parts.flatMap(p => p.id === id ? [ref] : ids.has(p.id) ? [] : [p]);
  d.slots = d.slots.filter(slot => !ids.has(slot.owner));
  if (outer) attach(outer,ref);
  product.definitions[child.id] = child;
  return id;
}
