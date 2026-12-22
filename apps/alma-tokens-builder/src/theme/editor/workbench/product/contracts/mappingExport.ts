import { presets, spacing } from '@alma-tokens/tokens/layout';
import { materialFields } from '@alma-tokens/tokens/materials';
import runtime from '@alma-tokens/core-tokens/binding?raw';
import { diagnostic, validate } from './document';
import { invalidRow } from './facetMap';
import { componentApi, emptyProduct, mergeLayer, type Context, type Product } from './model';
import { declaration, publicContract } from './publication';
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
    const { facets } = componentApi(d, context);

    const variantOverrides = d.variantOverrides ?? {};
    const contract = publicContract(product, context, d.id);
    const projections = contract.projections;
    const targets = [...Object.keys(variantOverrides), ...projections.map(r => r.target)];
    const base = targets.length ? resolve({ ...product, definitions: { ...product.definitions,
      [d.id]: { ...d, variantOverrides: {}, projections: {} } } }, context, d.id).values : {};
    const initial = Object.fromEntries(Object.entries(facets).filter(([, f]) => !f.compute).map(([id, field]) =>
      [id, field.target && targets.includes(field.target) ? base[field.target] : values[id]]));
    const inherited = Object.fromEntries(targets.map(t => [t, base[t]]));
    return [d.id, {
      name: d.name, parts: d.parts.map(({ id, name, component, when, settings, label }) => ({ id, name, component, when, settings, label })),
      slots: d.slots.map(({ id, name, owner, outlet, when, content, fallback }) => ({ id, name, owner, outlet, when, content, fallback })),
      facets, initial, projections, bindings: d.bindings, inherited, variantOverrides,
      events: d.events, locks: d.locks, overrides: layer.overrides[d.id] ?? {},
    }];
  }));
  const literal = (data: unknown) => JSON.stringify(data, null, 2) + ' as const;\n';
  return [
    '// AlmaDS facet maps · stable component and property IDs',
    'export const mappingVersion = 1 as const;',
    'export const base = ' + literal(product.base),
    'export const layout = ' + literal({ presets: { ...presets, ...product.layoutPresets }, spacing }),
    'export const defaults = ' + literal(layer.defaults),
    'export const mappingSchemes = ' + literal(schemes),
    ...Object.keys(schemes).map(id => declaration(publicContract(product, context, id),
      'Component_' + id.replaceAll('-', '_dash_') + 'Props')),
    'export type ComponentId = keyof typeof mappingSchemes;',
    runtime,
  ].join('\n');
}

// A single-root Vue adapter reuses the shipped mapping runtime and native
// component. The published package and its legacy props remain unchanged.
export function vueModule(product: Product, context: Context, id: string) {
  const layer = mergeLayer(product);
  const d = layer.definitions[id];
  const name = d.kitOwner && context.catalog[d.kitOwner]?.name;
  if (!name || !context.catalog[d.kitOwner!].publish || !/^[A-Za-z][A-Za-z0-9]*$/.test(name)
    || d.parts.length !== 1 || d.parts[0].component !== d.kitOwner || d.parts[0].id !== 'root')
    throw Error('This export needs a supported UI Kit root.');
  const api = publicContract(product, context, id);
  const runtimeProps = api.properties.map(field => {
    const type = field.type;
    const runtimeType = type.kind === 'boolean' ? 'type: Boolean, default: undefined, ' : '';
    const check = type.kind === 'enum' ? ', validator: (v: unknown) => (' + JSON.stringify(type.values) +
      ' as unknown[]).includes(v)' + (type.dimension ? " || typeof v === 'number'" : '') : '';
    return JSON.stringify(field.name) + ': { ' + runtimeType + 'required: ' + field.required + check + ' }';
  });
  const local = { ...emptyProduct(), definitions: { [id]: d }, overrides: { [id]: layer.overrides[id] ?? {} },
    defaults: { [d.kitOwner!]: layer.defaults[d.kitOwner!] ?? {} }, extends: undefined };
  const literals = JSON.stringify(Object.fromEntries(Object.entries(api.defaults).filter(([key]) =>
    key.startsWith('root.') && !api.projections.some(r => r.target === key) && !d.bindings[key] && !d.variantOverrides?.[key])));
  return [
    "import { defineComponent, h, type Component } from 'vue';",
    "import { " + name + " as Base } from '@alma-tokens/ds-vue';",
    mappingTypescript(local, context),
    declaration(api, name + 'Props'),
    'const scheme = mappingSchemes[' + JSON.stringify(id) + '];',
    'export const ' + name + ' = defineComponent((props: ' + name + 'Props, { slots, attrs }) => () => {',
    "  const result: Record<string, unknown> = Object.fromEntries(Object.entries(attrs).filter(([key]) => /^(?:id$|class$|style$|aria-|data-|on[A-Z])/.test(key)));",
    "  const material: Record<string, unknown> = {};",
    '  const values = { ...' + literals + ', ...mapInputs(scheme, props) };',
    "  for (const [key, value] of Object.entries(values)) {",
    "    if (!key.startsWith('root.')) continue;",
    "    const prop = key.slice(5);",
    "    if (" + JSON.stringify(materialFields) + ".includes(prop)) material[prop] = value;",
    "    else result[prop] = value;",
    "  }",
    "  if (Object.keys(material).length) result.materialOverrides = material;",
    '  return h(Base as Component, result, slots);',
    '}, { inheritAttrs: false, props: { ' + runtimeProps.join(', ') + ' } });',
  ].join('\n');
}
