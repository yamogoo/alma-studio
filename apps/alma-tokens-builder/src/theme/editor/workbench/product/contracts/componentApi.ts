import { accepts, get, isPublic, type Call, type Definition, type Facet } from './model';

export function setDirect(def: Definition, target: string, enabled: boolean) {
  const hidden = new Set(def.privateProps);
  if (enabled) hidden.delete(target);
  else hidden.add(target);
  def.privateProps = [...hidden];
  const explicit = new Set(def.directProps);
  if (enabled) explicit.add(target);
  else explicit.delete(target);
  def.directProps = [...explicit];
}

export function previewCall(api: Definition, call: Call = {}): Call {
  // A map edit or undo can invalidate temporary choices on several instances.
  const clean = { ...call };
  for (const bag of ['props', 'state'] as const) {
    if (!call[bag]) continue;
    clean[bag] = Object.fromEntries(Object.entries(call[bag]).filter(([key, value]) => {
      const f = get(api.facets, key);
      return f && (bag === 'state' ? f.state && !f.private : isPublic(f)) && accepts(f, value);
    }));
  }
  return clean;
}

const states = new Set(['state', 'disabled', 'readonly', 'pressed', 'selected', 'active', 'invalid', 'success', 'pending', 'loading']);
export function previewGroups(def: Definition, includePrivate = false) {
  const rows = Object.entries(def.facets).filter(([, f]) => includePrivate || !f.private);
  const group = (label: string, include: (f: Facet) => boolean) => ({ label, rows: rows.filter(([, f]) => include(f)) });
  return [
    group('Facets', f => !f.compute && !f.state && !f.automatic),
    group('States', f => !!f.state || !!f.automatic && states.has(f.name)),
    group('Props', f => !!f.automatic && !f.range && !states.has(f.name)),
    group('Material overrides', f => !!f.automatic && !!f.range),
    group('Computed', f => !!f.compute),
  ].filter(g => g.rows.length);
}
