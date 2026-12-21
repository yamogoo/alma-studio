// This dependency-free lookup is also shipped with the TypeScript mapping schemes.
type Scalar = string | number | boolean;
export type Condition =
  | { equals: [string, Scalar] }
  | { in: [string, Scalar[]] }
  | { all: Condition[] }
  | { any: Condition[] }
  | { not: Condition };
type Immutable<T> = { readonly [K in keyof T]: Immutable<T[K]> };
export function test(c: Immutable<Condition>, read: (key: string) => Scalar | undefined): boolean {
  if ('equals' in c) return read(c.equals[0]) === c.equals[1];
  if ('in' in c) return c.in[1].includes(read(c.in[0])!);
  if ('not' in c) return !test(c.not, read);
  if ('any' in c) return c.any.some(entry => test(entry, read));
  return c.all.every(entry => test(entry, read));
}
export function mapValue(binding: {
  readonly source: string;
  readonly map?: readonly { readonly from: Scalar; readonly to: Scalar }[];
  readonly fallback?: Scalar;
}, value: Scalar | undefined): Scalar | undefined {
  if (value === undefined) return binding.fallback;
  if (!binding.map) return value;
  return binding.map.find(row => row.from === value)?.to ?? binding.fallback;
}

type Output = Scalar | { ref: string } | { token: string };
type Input = {
  name: string; choices: readonly Scalar[]; dimension?: boolean; target?: string;
  compute?: { branches: readonly { if: Immutable<Condition>; then: Output }[]; else: Output };
};
type Scheme = {
  facets: Record<string, Input>;
  bindings: Record<string, Parameters<typeof mapValue>[0]>;
  variantOverrides: Record<string, Parameters<typeof mapValue>[0]>;
  inherited: Record<string, Scalar>;
  initial: Record<string, Scalar>;
};
type FacetOf<T extends Scheme> = T['facets'][keyof T['facets']];
type Choice<F> = F extends { choices: readonly (infer V)[] } ? V | (F extends { dimension: true } ? number : never) : never;

// Apply a resolved facet value to every connected property in this component.
// For computed facets the caller supplies the result of the ordered rules.
export function mapFacet<T extends Scheme, K extends FacetOf<T>['name']>(
  scheme: T, name: K, value: Choice<Extract<FacetOf<T>, { name: K }>> & Scalar,
): Record<string, Scalar> {
  const id = Object.keys(scheme.facets).find(key => scheme.facets[key].name === name);
  if (!id) throw Error('Unknown facet ' + name);
  const result: Record<string, Scalar> = {};
  for (const [target, binding] of [...Object.entries(scheme.bindings), ...Object.entries(scheme.variantOverrides)]) {
    if (binding.source !== id) continue;
    const mapped = mapValue(binding, value);
    if (mapped !== undefined) result[target] = mapped;
  }
  return result;
}

export type MappingInputs<T extends Scheme> = {
  [F in Exclude<FacetOf<T>, { compute: unknown }> as F['name']]?: Choice<F>;
};

// Evaluate public inputs and host states together. The host supplies external
// sources (part properties, slot presence and token IDs) by stable address.
export function mapInputs<T extends Scheme>(
  scheme: T, inputs: MappingInputs<T>, external: Record<string, Scalar | undefined> = {},
): Record<string, Scalar> {
  const supplied: Record<string, Scalar | undefined> = inputs;
  const cache = new Map<string, Scalar | undefined>();
  const exposed = new Map(Object.entries(scheme.facets).flatMap(([id, f]) => f.target ? [[f.target, id] as const] : []));
  function read(key: string): Scalar | undefined {
    if (cache.has(key)) return cache.get(key);
    const facet = scheme.facets[key];
    let value: Scalar | undefined;
    const rule = scheme.variantOverrides[key];
    const replacement = rule && mapValue(rule, read(rule.source));
    if (replacement !== undefined) value = replacement;
    else if (facet?.compute) {
      const rule = facet.compute;
      const result = rule.branches.find(branch => test(branch.if, read))?.then ?? rule.else;
      value = typeof result !== 'object' ? result : 'ref' in result ? read(result.ref) : external[result.token];
      if (value === undefined) throw Error('Missing result for ' + facet.name);
    } else if (facet) value = supplied[facet.name] ?? scheme.initial[key];
    else if (exposed.has(key)) value = read(exposed.get(key)!);
    else if (Object.hasOwn(external, key)) value = external[key];
    else if (scheme.bindings[key]) {
      const binding = scheme.bindings[key];
      value = mapValue(binding, read(binding.source));
    } else if (rule) value = scheme.inherited[key];
    else throw Error('Supply an external value for ' + key);
    cache.set(key, value);
    return value;
  }
  const result: Record<string, Scalar> = {};
  const targets = new Set([...exposed.keys(), ...Object.keys(scheme.bindings), ...Object.keys(scheme.variantOverrides)]);
  for (const key of targets) {
    const value = read(key);
    if (value !== undefined) result[key] = value;
  }
  return result;
}
