import { accepts, axesFor, get, type Axis, type Condition, type Context, type Definition, type Domain, type Group,
  type Layer, type Policy, type Slot, type Value, type Values } from './model';

export { test } from './binding';
export function operands(c: Condition): [string, Value[]][] {
  if ('compare' in c)return [[c.compare[0],c.compare[2]===undefined?[]:[c.compare[2]]]];
  if ('equals' in c) return [[c.equals[0], [c.equals[1]]]];
  if ('in' in c) return [c.in];
  if ('not' in c) return operands(c.not);
  return ('any' in c ? c.any : c.all).flatMap(operands);
}
export function describe(c: Condition): string {
  if ('compare' in c)return c.compare.join(' ');
  if ('equals' in c) return c.equals.join(' = ');
  if ('in' in c) return c.in[0] + ' ∈ [' + c.in[1].join(', ') + ']';
  if ('not' in c) return 'NOT (' + describe(c.not) + ')';
  return '(' + ('any' in c ? c.any.map(describe).join(' OR ') : c.all.map(describe).join(' AND ')) + ')';
}
export function groups(rule: Policy, ctx: Context): Group[] {
  if (rule.variants === 'all') return [{}];
  return [...rule.variants, ...(rule.named ?? []).flatMap(id => {
    const ref = get(ctx.variants, id);
    return ref?.component === rule.component ? [ref.axes] : [];
  })];
}
export const summary = (group: Group) => Object.values(group).map(values => values.join(' / ')).join(' · ') || 'All valid variants';
export const matches = (group: Group, props: Values) =>
  Object.entries(group).every(([key, choices]) => choices.includes(get(props, key)!));
export function activeTreatment(values:Values,axes:Record<string,Axis>){
  const byIntent=axes.treatment?.treatmentsByIntent
  if(!byIntent||values.treatment===undefined)return true
  const intent=String(values.intent??axes.intent.initial)
  return !!get(byIntent,intent)?.includes(String(values.treatment))
}
export const validPair = (values: Values) => values.intent !== 'debug' || values.prominence === 'high';

// Complete only the constrained axes. Picking either axis first applies the same intersection.
export function choices(rule: Policy, ctx: Context, layer: Layer, partial: Values = {}): Values[] {
  const axes = axesFor(layer, ctx, rule.component);
  if (Object.entries(partial).some(([k, v]) => !accepts(get(axes, k), v))) return [];
  const options: Values[] = [];
  for (const group of groups(rule, ctx)) {
    const props = { ...rule.preferred, ...partial };
    let possible = true;
    for (const [key, domain] of Object.entries(group)) {
      const chosen = get(partial, key);
      const allowed = domain.filter(v => accepts(get(axes, key), v) && (chosen === undefined || chosen === v));
      if (!allowed.length) { possible = false; break; }
      const preferred = get(rule.preferred, key);
      props[key] = preferred !== undefined && allowed.includes(preferred) ? preferred : allowed[0];
    }
    if (props.intent === 'debug' && props.prominence !== 'high') {
      if (partial.prominence === undefined && (!group.prominence || group.prominence.includes('high'))) props.prominence = 'high';
      else if (partial.intent === undefined) {
        const alternative = group.intent?.find(v => v !== 'debug');
        if (alternative !== undefined) props.intent = alternative;
      }
    }
    if (possible && validPair(props) && activeTreatment(props,axes)) options.push(props);
  }
  return options;
}

export function combinations(keys: string[], domains: Record<string, Domain>, limit = 128) {
  let rows: Values[] = [{}];
  let complete = true;
  for (const key of keys) {
    const axis = get(domains, key);
    if (!axis?.choices.length) return { rows: [], complete: false };
    if (axis.dimension || rows.length * axis.choices.length > limit) complete = false;
    const next: Values[] = [];
    for (const row of rows) {
      for (const value of axis.choices.slice(0, limit - next.length)) next.push({ ...row, [key]: value });
      if (next.length === limit) break;
    }
    rows = next;
  }
  return { rows, complete };
}
// A slot only participates when it declares a provider and a recipient opts in.
// Re-evaluate the structural route after edits. A row's child menu can therefore
// skip its visual Item while still seeing the containing menu's provider.
export function slotSource(def: Definition, target: string, parents?: ReadonlyMap<string, Slot>) {
  const binding = get(def.bindings, target)
  if (binding?.context !== 'compositionIntent') return
  const seen = new Set<string>()
  let id = target.split('.')[0]
  while (!seen.has(id)) {
    seen.add(id)
    const slot = parents ? parents.get(id) : def.slots.find(s => s.content?.includes(id) || s.fallback.includes(id))
    if (!slot) return
    const source = get(slot.provide, binding.context)
    if (source !== undefined) return source
    id = slot.owner
  }
}

export function dependencies(def: Definition, key: string) {
  const refs = new Set<string>();
  const check = (name: string, c?: Condition) => {
    if (c && operands(c).some(([id]) => id === key)) refs.add(name);
  };
  for(const usage of def.usages ?? []){
    const path='usage/'+usage.id
    for(const rule of [usage.when,usage.required,usage.forbidden])check(path,rule)
    for(const example of usage.examples)if(example.definitionId===def.id &&
      [example.call.props,example.call.state,example.call.slots].some(bag=>bag&&Object.hasOwn(bag,key)))refs.add(path)
  }
  for (const [name, f] of Object.entries(def.facets)) {
    if (f.target === key) refs.add(name);
    if (f.compute) {
      for (const b of f.compute.branches) check(name, b.if);
      for (const r of [...f.compute.branches.map(b => b.then), f.compute.else])
        if (typeof r === 'object' && 'ref' in r && r.ref === key) refs.add(name);
    }
  }
  for (const [id, route] of Object.entries(def.projections ?? {}))
    if (route.source === key || route.target === key) refs.add(id);
  for (const [name, b] of Object.entries(def.bindings)) if (b.source === key || (b.context && slotSource(def, name) === key)) refs.add(name);
  for (const [name, b] of Object.entries(def.variantOverrides ?? {})) if (b.source === key) refs.add(name);
  for (const p of def.parts) {check(p.id,p.when);check(p.id,p.visibleWhen)}
  for (const s of def.slots) {
    check(s.id, s.when);
    for (const rule of s.accept) check(s.id, rule.when);
  }
  if (def.host?.hasValue === key) refs.add('host');
  return [...refs];
}
