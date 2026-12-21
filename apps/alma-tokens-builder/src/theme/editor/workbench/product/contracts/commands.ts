import { accepts, copy, exposed, get, mergeLayer, type Assignment, type Binding, type Definition,
  type Domain, type Facet, type Product } from './model';

export function expose(d: Definition, key: string, target: string, axis: Domain, facet: Facet) {
  if (get(d.bindings, target) || get(d.locks, target) || exposed(d, target) || get(d.facets, key))
    throw Error('Remove the lock, Expose or Bind first.');
  if (!facet.choices.length || facet.choices.some(v => !accepts(axis, v))) throw Error('Choose a subset of the target domain.');
  d.facets[key] = { ...facet, target };
}
export function changeSource(p: Product, id: string, key: string, command:
  | { op: 'set' | 'unbind'; value: Assignment }
  | { op: 'bind'; binding: Binding }
  | { op: 'lock'; inherited?: Assignment }
  | { op: 'reset' | 'unlock' }) {
  const layer = mergeLayer(p);
  const d = layer.definitions[id];
  const locked = get(d.locks, key);
  const bound = get(d.bindings, key);
  const local = get(layer.overrides[id], key);
  if (get(d.facets, key)?.compute) throw Error('Open the computation to edit this value.');
  if (locked && command.op !== 'unlock') throw Error('Unlock at the source first.');
  if (command.op === 'unlock' && p.extends?.definitions[id]?.locks[key]) throw Error('Only the base owner can unlock.');
  if (command.op === 'set' && bound) throw Error('Edit the source or Unbind and override.');
  if (command.op === 'bind' && exposed(d, key)) throw Error('Bind to the public input instead.');
  if (command.op === 'lock' && exposed(d, key)) throw Error('Remove Expose before locking this value.');
  if (command.op === 'lock' && d.variantOverrides?.[key]) throw Error('Clear the facet overrides before locking this property.');
  if (command.op === 'lock' && !bound && local === undefined && command.inherited === undefined) throw Error('Set an override first.');
  const patch = p.overrides[id] ?? {};
  if (command.op === 'bind' && get(p.extends?.overrides[id], key) !== undefined) throw Error('Remove the inherited override at its source.');
  if (command.op === 'bind' || command.op === 'unbind' || command.op === 'lock' || command.op === 'unlock') {
    const next = p.definitions[id] ??= copy(d);
    if (command.op === 'bind') { next.bindings[key] = command.binding; delete patch[key]; }
    if (command.op === 'unbind') delete next.bindings[key];
    if (command.op === 'unlock') delete next.locks[key];
    if (command.op === 'lock') {
      if (!bound && local === undefined) patch[key] = command.inherited!;
      next.locks[key] = bound ? 'binding' : 'value';
    }
  }
  if (command.op === 'set' || command.op === 'unbind') patch[key] = command.value;
  if (command.op === 'reset') delete patch[key];
  if (Object.keys(patch).length) p.overrides[id] = patch;
  else delete p.overrides[id];
}
export function resetGroup(p: Product, id: string, part: string) {
  const d = mergeLayer(p).definitions[id];
  let skipped = 0;
  for (const key of Object.keys(p.overrides[id] ?? {})) if (key.startsWith(part + '.')) {
    if (d.locks[key]) skipped++;
    else changeSource(p, id, key, { op: 'reset' });
  }
  return skipped;
}
