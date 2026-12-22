import { mapValue } from './binding';
import { changeSource } from './commands';
import { decisions } from './document';
import { accepts, compatible, exposed, get, mergeLayer, sources, validId,
  type Axis, type Binding, type Context, type Definition, type Facet, type Product, type Value, type Values } from './model';
import { combinations, dependencies } from './rules';

export function parseChoices(text: string): Value[] {
  return text.split(',').map(token => {
    const value = token.trim();
    if (value === 'true' || value === 'false') return value === 'true';
    return value && Number.isFinite(Number(value)) ? Number(value) : value;
  });
}

function insert(d: Definition, facet: Facet) {
  if (!validId(facet.name) || Object.values(d.facets).some(f => f.name === facet.name) ||
    d.slots.some(s => s.name === facet.name) || get(d.events, facet.name))
    throw Error('Choose a unique name using letters, digits, underscores or hyphens.');
  if (!facet.choices.length || facet.choices.includes('') || new Set(facet.choices).size !== facet.choices.length)
    throw Error('Enter distinct, non-empty values.');
  const id = crypto.randomUUID();
  d.facets[id] = facet;
  return id;
}

export function addInput(d: Definition, name: string, text: string, state = false) {
  const choices = state ? [false, true] : parseChoices(text);
  return insert(d, { name: name.trim(), choices, initial: choices[0], ...(state && { state }) });
}

export function protectedTarget(p: Product, d: Definition, key: string, axis: Axis) {
  if (axis.recipeLocked || d.locks[key]) return 'Locked';
  if (exposed(d, key)) return 'Exposed';
  if (get(p.extends?.overrides[d.id], key) !== undefined) return 'Inherited override';
  return '';
}

// Begin with a total map. Matching literals transfer directly, all others
// keep the current effective value until the designer connects them.
export function link(p: Product, ctx: Context, id: string, source: string, target: string, values: Values) {
  const layer = mergeLayer(p);
  const d = layer.definitions[id];
  const domains = sources(d, layer, ctx);
  const from = get(domains, source), to = get(domains, target);
  if (!from || !to || source === target || !d.parts.some(part => target.startsWith(part.id + '.')))
    throw Error('Select a source and a different property.');
  if (d.bindings[target] || protectedTarget(p, d, target, to)) throw Error('This property already has an owner.');
  const current = values[target];
  const fallback = accepts(to, current) ? current : to.choices[0];
  const binding: Binding = { source };
  if (!compatible(from, to)) {
    binding.map = from.choices.map(value => ({ from: value, to: accepts(to, value) ? value : fallback }));
    if (from.dimension || from.range) binding.fallback = fallback;
  }
  changeSource(p, id, target, { op: 'bind', binding });
}

export function setPair(binding: Binding, domain: Axis, from: Value, to: Value | undefined) {
  if (!binding.map) {
    if (from === to) return;
    binding.map = domain.choices.map(value => ({ from: value, to: value }));
    if (domain.dimension || domain.range) binding.fallback ??= domain.choices[0];
  }
  const index = binding.map.findIndex(row => row.from === from);
  if (to === undefined) {
    if (index !== -1) binding.map.splice(index, 1);
  } else if (index === -1) binding.map.push({ from, to });
  else binding.map[index].to = to;
}

export function overrideValue(d: Definition, source: string, target: string, axis: Axis, from: Value, to?: Value) {
  if (d.locks[target] || axis.recipeLocked) throw Error('Unlock this property first.');
  if (!accepts(d.facets[source], from) || (to !== undefined && !accepts(axis, to))) throw Error('Invalid facet override.');
  const current = d.variantOverrides?.[target];
  if (current && current.source !== source) throw Error('Another facet overrides this property.');
  if (!current && to === undefined) return;
  const overrides = d.variantOverrides ??= {};
  const rule = overrides[target] ??= { source, map: [] };
  setPair(rule, d.facets[source], from, to);
  if (!rule.map.length) delete overrides[target];
}

// A valid default can hide an invalid pair on another row, such as debug
// intent with low prominence. Check the same bounded trials as the inspector.
export function invalidRow(p: Product, ctx: Context, d: Definition) {
  const keys = new Set([...Object.values(d.bindings), ...Object.values(d.variantOverrides ?? {})].map(b => b.source));
  for (const key of keys) {
    if (!d.facets[key]) continue;
    for (const row of decisions(p, ctx, d, key).rows) {
      const issue = row.errors.find(i => i.code === 'combination' || i.code === 'binding' || i.code === 'result');
      if (issue) return { key, value: row.value, reason: d.facets[key].name + ' · ' + row.value + ' · ' + issue.reason };
    }
  }
}

// Expand one property into a computed decision table, retaining all its existing
// assignments. Other properties keep their simpler, single-axis bindings.
export function combine(p: Product, id: string, target: string, other: string) {
  const d = p.definitions[id];
  const binding = d.bindings[target];
  const first = binding.source;
  const a = d.facets[first], b = d.facets[other];
  if (!a || !b || first === other || a.range || b.range || a.dimension || b.dimension || d.locks[target])
    throw Error('Select two distinct finite facets on an unlocked property.');
  const { rows, complete } = combinations([first, other], d.facets);
  if (!complete) throw Error('More than 128 combinations. Use a computed facet with conditions.');
  const choices = rows.map(row => [row[first], row[other]].map(v => typeof v === 'string' && !/^[\w-]+$/.test(v)
    ? JSON.stringify(v) : String(v)).join(' × '));
  const base = a.name + '_' + b.name;
  let name = base;
  for (let i = 2; Object.values(d.facets).some(f => f.name === name); i++) name = base + '_' + i;
  const map = rows.map((row, i) => {
    const to = mapValue(binding, row[first]);
    if (to === undefined) throw Error('Complete the first map before combining axes.');
    return { from: choices[i], to };
  });
  const source = insert(d, { name, choices, compute: {
    branches: rows.slice(0, -1).map((row, i) => ({ id: crypto.randomUUID(),
      if: { all: [{ equals: [first, row[first]] }, { equals: [other, row[other]] }] }, then: choices[i] })),
    else: choices.at(-1)!,
  } });
  changeSource(p, id, target, { op: 'bind', binding: { ...binding, source, map } });
  // A visual state and its sparse property overrides travel together when
  // adding a second input. Keep the original routes for unrelated properties.
  if (target.endsWith('.state')) {
    const prefix = target.slice(0, -'state'.length);
    for (const [key, rule] of Object.entries(d.variantOverrides ?? {})) {
      if (rule.source !== first || !key.startsWith(prefix)) continue;
      const expanded = rows.flatMap((row, i) => {
        const to = mapValue(rule, row[first]);
        return to === undefined ? [] : [{ from: choices[i], to }];
      });
      rule.map = expanded;
      rule.source = source;
    }
  }
  return source;
}

interface Route {
  key: string;
  values?: Value[];
}
export interface Pattern {
  name: string;
  label: string;
  choices: Value[];
  initial: Value;
  interactionPart?: string;
  routes: Route[];
  unavailable?: string;
  source?: string;
}

// The catalog determines which patterns are possible. Only an explicit choice
// creates a facet. A pattern is a starting point, and owns no rules after that.
export function patternsFor(p: Product, ctx: Context, id: string, part: string, values: Values) {
  const d = p.definitions[id];
  const domains = sources(d, mergeLayer(p), ctx);
  const patterns: Pattern[] = [];
  const key = (prop: string) => part + '.' + prop;
  const axis = (prop: string) => get(domains, key(prop));
  const flag = (prop: string) => accepts(axis(prop), false) && accepts(axis(prop), true);
  const initial = (prop: string) => values[key(prop)] ?? axis(prop)!.choices[0];
  function direct(name: string, label: string) {
    const domain = axis(name);
    if (!domain?.choices.length || domain.range || domain.dimension) return;
    const self = name === 'state';
    const start = self && accepts(domain, 'default') ? 'default' : initial(name);
    patterns.push({ name, label, choices: [...domain.choices], initial: start,
      ...(self && { interactionPart: part }), routes: [{ key: key(name) }] });
  }
  direct('state', 'State');
  if (flag('invalid') && flag('success')) patterns.push({
    name: 'validation', label: 'Validation', choices: ['default', 'error', 'success'], initial: 'default',
    routes: [{ key: key('invalid'), values: [false, true, false] }, { key: key('success'), values: [false, false, true] }],
  });
  if (!axis('state') && flag('disabled')) {
    const flags = ['disabled', 'readonly'].filter(flag);
    const choices = ['default', ...flags];
    patterns.push({ name: 'state', label: 'State', choices, initial: flags.find(k => values[key(k)]) ?? 'default',
      routes: flags.map(k => ({ key: key(k), values: choices.map(v => v === k) })) });
  }
  if (accepts(axis('intent'), 'danger') && accepts(axis('intent'), 'success')) patterns.push({
    name: 'status', label: 'Status', choices: ['default', 'error', 'success'], initial: 'default',
    routes: [{ key: key('intent'), values: [initial('intent'), 'danger', 'success'] }],
  });
  direct('size', 'Size');
  direct('intent', 'Intent');
  direct('treatment', 'Treatment');
  direct('prominence', 'Prominence');
  direct('selected', 'Selection');
  const ownerOf = (route: Route) => d.bindings[route.key]?.source ?? exposed(d, route.key);
  for (const pattern of patterns) {
    // Status and Intent share a target. Match the input domain as well as
    // every route so a conflicting or computed owner never gets toggled.
    const source = ownerOf(pattern.routes[0]);
    const facet = source && d.facets[source];
    if (source && facet && !facet.compute && facet.interactionPart === pattern.interactionPart &&
        pattern.routes.every(route => ownerOf(route) === source) &&
        facet.choices.length === pattern.choices.length && pattern.choices.every(v => facet.choices.includes(v)))
      pattern.source = source;
    for (const { key } of pattern.routes) {
      const owner = d.bindings[key]?.source;
      pattern.unavailable = owner ? 'Mapped by ' + (domains[owner]?.display ?? owner) : protectedTarget(p, d, key, domains[key]);
      if (pattern.unavailable) break;
    }
    if (pattern.interactionPart && Object.values(d.facets).some(f => f.interactionPart === part))
      pattern.unavailable = 'Self state already added';
  }
  return patterns;
}

export function applyPattern(p: Product, ctx: Context, id: string, part: string, name: string, values: Values) {
  const pattern = patternsFor(p, ctx, id, part, values).find(row => row.name === name);
  if (!pattern || pattern.unavailable) throw Error(pattern?.unavailable || 'Unsupported pattern');
  const d = p.definitions[id];
  const { choices, initial, interactionPart } = pattern;
  let apiName = name;
  for (let n = 2; Object.values(d.facets).some(f => f.name === apiName) ||
    d.slots.some(s => s.name === apiName) || get(d.events, apiName); n++) apiName = name + n;
  const source = insert(d, { name: apiName, choices, initial, ...(interactionPart && { interactionPart, state: true }) });
  for (const route of pattern.routes) {
    const binding: Binding = { source };
    if (route.values) binding.map = choices.map((from, i) => ({ from, to: route.values![i] }));
    changeSource(p, id, route.key, { op: 'bind', binding });
  }
  return source;
}

// Undo a fresh selection without removing saved facets or subsequent graph edits.
export function selectPattern(p: Product, ctx: Context, id: string, part: string, pattern: Pattern, values: Values) {
  const d = p.definitions[id];
  const previous = pattern.routes.map(({ key }) => ({ key, value: p.overrides[id]?.[key] }));
  const source = applyPattern(p, ctx, id, part, pattern.name, values);
  const signature = () => JSON.stringify([d.facets[source], ...previous.map(({ key }) => d.bindings[key])]);
  const initial = signature();
  function undo() {
    if (signature() !== initial || previous.some(({ key }) => d.locks[key]) ||
        dependencies(d, source).some(ref => !previous.some(({ key }) => key === ref)) ||
        Object.values(d.variantOverrides ?? {}).some(rule => rule.source === source)) return false;
    for (const { key, value } of previous) {
      delete d.bindings[key];
      if (value !== undefined) (p.overrides[id] ??= {})[key] = value;
    }
    delete d.facets[source];
    return true;
  }
  return { source, undo };
}
