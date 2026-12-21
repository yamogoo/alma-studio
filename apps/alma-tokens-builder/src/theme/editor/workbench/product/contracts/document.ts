import { copy, get, sources, isPublic, mergeLayer, type Call, type Context, type Definition, type Diagnostic,
  type Instance, type Product, type Value, type Values } from './model';
import { combinations, dependencies, describe, groups } from './rules';
import { resolve } from './resolve';

export function decisionInputs(product: Product, ctx: Context, d: Definition, key: string) {
  const deps = new Set<string>();
  const inputs = sources(d, mergeLayer(product), ctx);
  const seen = new Set<string>();
  let complete = true;
  function collect(id: string) {
    if (seen.has(id)) return;
    seen.add(id);
    const f = get(d.facets, id);
    if (f && !f.compute) { deps.add(id); return; }
    const override = get(d.variantOverrides, id);
    if (override) collect(override.source);
    const source = get(d.bindings, id)?.source;
    if (source) return collect(source);
    const exposed = Object.entries(d.facets).find(([, f]) => f.target === id);
    if (exposed) return collect(exposed[0]);
    if (!f) { complete = false; return; }
    for (const name of Object.keys(inputs)) if (dependencies(d, name).includes(id)) collect(name);
  }
  collect(key);
  return { keys: [...deps], complete };
}
export function decisions(product: Product, ctx: Context, d: Definition, key: string) {
  const inputs = decisionInputs(product, ctx, d, key);
  const matrix = combinations(inputs.keys, d.facets);
  const rows = matrix.rows.map(args => {
    const props: Values = {}, state: Values = {};
    for (const [id, value] of Object.entries(args)) (d.facets[id].state ? state : props)[id] = value;
    const result = resolve(product, ctx, d.id, { props, state });
    const trace = result.traces[key];
    return { args, props, state, branch: trace?.branch, value: trace?.value, active: result.active,
      errors: result.issues.filter(i => !i.warning) };
  });
  const complete = inputs.complete && matrix.complete;
  const branches = d.facets[key]?.compute?.branches ?? [];
  return { rows, complete, unreachable: complete ? branches.filter(b => !rows.some(r => r.branch === b.id)).map(b => b.id) : [] };
}
export function validate(p: Product, ctx: Context): Diagnostic[] {
  const ids = Object.keys(mergeLayer(p).definitions);
  if (!ids.length) return resolve(p, ctx, '').issues.filter(issue => issue.address !== '/');
  return ids.flatMap(id => resolve(p, ctx, id).issues);
}
export const diagnostic = (i: Diagnostic) => [i.code, i.address, i.reason, i.fix, i.chain.join(' → ')].join(' · ');

function format(v: unknown): string {
  return typeof v === 'object' ? JSON.stringify(v) : v === undefined ? 'unspecified' : String(v);
}
function explain(tree: Instance, lines: string[]) {
  for (const [key, t] of Object.entries(tree.traces)) {
    if (!key.includes('.') || key.startsWith('slot.') || !tree.active[key.split('.')[0]]) continue;
    lines.push('  - ' + tree.path + '/' + key + ' = ' + t.value + ' · ' + t.source + ' ← ' + t.chain.join(' ← '));
  }
  for (const child of Object.values(tree.children)) if (child.roots.length) explain(child, lines);
}
export function instructions(p: Product, ctx: Context, d: Definition, input?: Call) {
  const defaults = resolve(p, ctx, d.id);
  const call = input ?? { state: d.host?.hasValue ? { [d.host.hasValue]: true } : {} };
  const sample = resolve(p, ctx, d.id, call);
  const lines = ['### ' + d.name + ' (' + d.id + ')', '', 'Base ' + p.base.id + ' @ ' + p.base.revision,
    'Host · ' + (d.host?.description || 'unspecified'), ''];
  const tables: Record<string, ReturnType<typeof decisions>> = {};
  for (const [key, f] of Object.entries(d.facets)) {
    lines.push('- ' + (f.interactionPart ? 'Self state of ' + f.interactionPart : f.state ? 'Host state' : isPublic(f) ? 'Public input' : 'Computed · read only') + ' ' + f.name +
      ' [' + key + '] · ' + f.choices.join(' | ') + ' · default ' + format(defaults.values[key]) + (f.target ? ' → ' + f.target : ''));
    if (f.compute) {
      const table = tables[key] = decisions(p, ctx, d, key);
      lines.push('  - First matching branch wins');
      for (const b of f.compute.branches) lines.push('  - If ' + describe(b.if) + ' → ' + format(b.then) + ' [' + b.id + ']');
      lines.push('  - Else → ' + format(f.compute.else), table.complete ? '  - All combinations' : '  - Examples only');
      for (const row of table.rows) lines.push('    - ' + format(row.args) + ' → ' + format(row.value) + ' (' + row.branch + ')');
      for (const id of table.unreachable) lines.push('  - Unreachable branch ' + id);
    }
  }
  for (const part of d.parts) {
    lines.push('- ' + part.id + ' · ' + part.component + ' · ' + (part.label ?? part.glyph ?? 'name unspecified') +
      (part.search ? ' · searchbox' : '') + (part.when ? ' · Show when ' + describe(part.when) : ''));
  }
  for (const [event, source] of Object.entries(d.events)) lines.push('- Emit ' + event + ' on ' + source.part + '.' + source.on);
  for (const [name, value] of Object.entries(mergeLayer(p).overrides[d.id] ?? {})) lines.push('- Override ' + name + ' = ' + format(value));
  for (const [name, b] of Object.entries(d.bindings)) lines.push('- Bind ' + b.source + ' → ' + name +
    (b.map ? ' · ' + b.map.map(row => row.from + ' → ' + row.to).join(', ') : '') + (b.fallback !== undefined ? ' · fallback ' + b.fallback : ''));
  for (const [name, override] of Object.entries(d.variantOverrides ?? {})) {
    for (const row of override.map) lines.push('- When ' + d.facets[override.source].name + ' = ' + row.from + ', override ' + name + ' → ' + row.to);
  }
  for (const [name, lock] of Object.entries(d.locks)) lines.push('- Lock ' + name + ' · ' + lock + ' · consumer changes forbidden');
  for (const s of d.slots) {
    lines.push('- Slot ' + (s.name ?? '(private)') + ' [' + s.id + '] → ' + s.owner + '.' + s.outlet +
      ' · ' + s.min + '–' + s.max + ' · fallback ' + format(s.fallback) + ' · content ' + format(s.content) +
      (s.when ? ' · Show when ' + describe(s.when) : ''));
    for (const rule of s.accept) lines.push('  - ' + rule.component + (rule.when ? ' only when ' + describe(rule.when) : '') +
      ' · ' + (rule.variants === 'all' ? 'all valid variants' : groups(rule, ctx).map(format).join(' OR ') || 'none') +
      (rule.preferred ? ' · preferred ' + format(rule.preferred) : ''));
  }
  lines.push('', 'Example · ' + format(call), '');
  for (const [key, facet] of Object.entries(d.facets)) if (facet.compute) {
    lines.push('- ' + facet.name + ' = ' + sample.values[key] + ' ← ' + sample.traces[key]?.chain.join(' ← '));
  }
  explain(sample, lines);
  function surfaces(nodes: Instance['roots']) {
    for (const node of nodes) {
      if (node.material) lines.push('- ' + node.path + '.' + node.material.part + ' · ' + format(node.material));
      for (const children of Object.values(node.slots)) surfaces(children);
    }
  }
  surfaces(sample.roots);
  return { defaults, call, sample, tables, markdown: lines.join('\n').replaceAll('<', '&lt;') };
}
export function agent(p: Product, ctx: Context) {
  const issues = validate(p, ctx);
  if (issues.some(issue => !issue.warning)) throw Error(issues.map(diagnostic).join('\n'));
  const layer = mergeLayer(p);
  const docs = Object.values(layer.definitions).map(d => [d.id, instructions(p, ctx, d)] as const);
  const used = new Set([...Object.keys(layer.defaults), ...Object.values(layer.definitions).flatMap(d =>
    [...d.parts, ...d.slots.flatMap(s => s.accept)].map(row => row.component))]);
  const variants = new Set(Object.values(layer.definitions).flatMap(d => d.slots.flatMap(s => s.accept.flatMap(rule => rule.named ?? []))));
  const context = { ...ctx, catalog: Object.fromEntries(Object.entries(ctx.catalog).filter(([id]) => used.has(id))),
    variants: Object.fromEntries(Object.entries(ctx.variants).filter(([id]) => variants.has(id))) };
  const markdown = ['## Product compositions', '', 'Use public inputs only. Omitted content selects fallback. An explicit empty list suppresses fallback.',
    'Within a variant group all axes must match. Alternatives are joined by OR. Unlisted types are forbidden.',
    'Product defaults · ' + format(layer.defaults), '', ...docs.map(([, doc]) => doc.markdown + '\n')].join('\n');
  return { context, components: Object.fromEntries(docs), markdown };
}

// Local definitions are complete. A derived product ships its pinned parent and
// a structural patch per changed definition, independently of its value patch.
export function pack(p: Product) {
  const result = copy(p);
  const changes: Record<string, Partial<Definition>> = {};
  for (const [id, d] of Object.entries(result.definitions)) {
    const base = get(result.extends?.definitions, id);
    if (!base) continue;
    changes[id] = Object.fromEntries(Object.entries(d).filter(([key, v]) => JSON.stringify(v) !== JSON.stringify(base[key as keyof Definition])));
    if (base.host && !d.host) Object.assign(changes[id], { host: null });
    delete result.definitions[id];
  }
  return { ...result, changes };
}
export function unpack(raw: ReturnType<typeof pack>) {
  const { changes, ...p } = copy(raw);
  for (const [id, change] of Object.entries(changes ?? {})) {
    const base = get(p.extends?.definitions, id);
    if (!base) throw Error('Restore the pinned definition ' + id + ' before applying structural changes.');
    const def = { ...base, ...change };
    if (def.host === null) delete def.host;
    p.definitions[id] = def;
  }
  return p;
}
