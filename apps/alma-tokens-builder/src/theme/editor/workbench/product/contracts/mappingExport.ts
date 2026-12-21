import runtime from './binding.ts?raw';
import { diagnostic, validate } from './document';
import { invalidRow } from './facetMap';
import { mergeLayer, type Context, type Product } from './model';
import { resolve } from './resolve';

// Export the effective contract with stable addresses. Presentation data such
// as embedded images, canvas layout and transient preview values stays private.
export function mappingTypescript(product: Product, context: Context): string {
  const issues = validate(product, context).filter(i => !i.warning);
  if (issues.length) throw Error(issues.map(diagnostic).join('\n'));
  const layer = mergeLayer(product);
  const schemes = Object.fromEntries(Object.values(layer.definitions).map(d => {
    const invalid = invalidRow(product, context, d);
    if (invalid) throw Error(d.name + ' · ' + invalid.reason);
    const { values } = resolve(product, context, d.id);
    const initial = Object.fromEntries(Object.entries(d.facets).filter(([, f]) => !f.compute).map(([id]) => [id, values[id]]));
    const variantOverrides = d.variantOverrides ?? {};
    const targets = Object.keys(variantOverrides);
    const base = targets.length ? resolve({ ...product, definitions: { ...product.definitions,
      [d.id]: { ...d, variantOverrides: {} } } }, context, d.id).values : {};
    const inherited = Object.fromEntries(targets.map(t => [t, base[t]]));
    return [d.id, {
      name: d.name, parts: d.parts.map(({ id, name, component, when }) => ({ id, name, component, when })),
      slots: d.slots.map(({ id, name, owner, outlet, when }) => ({ id, name, owner, outlet, when })),
      facets: d.facets, initial, bindings: d.bindings, inherited, variantOverrides,
      locks: d.locks, overrides: layer.overrides[d.id] ?? {},
    }];
  }));
  const literal = (data: unknown) => JSON.stringify(data, null, 2) + ' as const;\n';
  return [
    '// AlmaDS facet maps · stable component and property IDs',
    'export const mappingVersion = 1 as const;',
    'export const base = ' + literal(product.base),
    'export const defaults = ' + literal(layer.defaults),
    'export const mappingSchemes = ' + literal(schemes),
    'export type ComponentId = keyof typeof mappingSchemes;',
    runtime,
  ].join('\n');
}
