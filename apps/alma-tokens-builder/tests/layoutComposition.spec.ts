import { expect, it } from 'vitest';
import { extractPart, wrap, unwrap, treeRows, duplicatePart, nest, movePart } from '../src/theme/editor/workbench/product/contracts/layoutTree';
import { mappingTypescript } from '../src/theme/editor/workbench/product/contracts/mappingExport';
import { productCatalog, newComponent } from '../src/theme/editor/workbench/product/axes';
import { promote } from '../src/theme/editor/workbench/product/contracts/canvas';
import { componentOrigin } from '../src/theme/editor/workbench/componentOrigin';
import { emptyProduct } from '../src/theme/editor/workbench/product/contracts/model';
import { pack, unpack, validate, agent } from '../src/theme/editor/workbench/product/contracts/document';
import { resolve } from '../src/theme/editor/workbench/product/contracts/resolve';

const ctx = { catalog: productCatalog, variants: {}, dimensions: {} };
for (const component of ['loginForm', 'registrationForm'] as const) {
  it('renders and round trips the ' + component + ' definition without overrides', () => {
    const product = emptyProduct();
    const d = promote(product, newComponent(component));
    expect(validate(product, ctx)).toEqual([]);
    expect(product.overrides).toEqual({});
    expect(unpack(pack(product))).toEqual(product);
    expect(agent(product, ctx).contracts[d.id]).toBeDefined();
    const tree = resolve(product, ctx, d.id, { props: { disabled: true, showProviders: false, loading: true } });
    expect(tree.issues).toEqual([]);
    expect(tree.active.provider).toBe(false);
    expect(tree.values['email.disabled']).toBe(true);
    expect(tree.values['form.busy']).toBe(true);
    expect(tree.roots[0].slots.default[0].props.preset).toBe('panel');
    expect(tree.traces['body.gap'].source).toBe('Configured');
  });
}

it('keeps part IDs and order when wrapping, nesting and duplicating', () => {
  const product = emptyProduct();
  const d = promote(product, newComponent('loginForm'));
  const order = () => treeRows(d).map(({ part }) => part.id);
  const before = order();
  const wrapper = wrap(d, 'header', 'container');
  expect(order().indexOf(wrapper)).toBe(before.indexOf('header'));
  expect(validate(product,ctx)).toEqual([]);
  unwrap(d,wrapper);
  expect(order()).toEqual(before);
  const copy = duplicatePart(d,'description',product);
  movePart(d,copy,-1);
  expect(order().indexOf(copy)).toBeLessThan(order().indexOf('description'));
  nest(d,d.parts.find(p => p.id === copy)!,'footer');
  expect(order().at(-1)).toBe(copy);
  expect(() => nest(d,d.parts.find(p => p.id === 'body')!,'footer')).toThrow();
  expect(validate(product,ctx)).toEqual([]);
});

it('serializes shared presets and blocks invalid or unapproved composition data', () => {
  const product = emptyProduct();
  const d = promote(product, newComponent('loginForm'));
  product.layoutPresets = { compactPanel: { extends: 'panel', inset: 'field', compact: {inset: 'none'} } };
  d.parts.find(p => p.id === 'panel')!.settings!.preset = 'compactPanel';
  expect(validate(product,ctx)).toEqual([]);
  expect(mappingTypescript(product,ctx)).toContain('compactPanel');
  expect(pack(unpack(pack(product)))).toEqual(pack(product));
  product.overrides[d.id] = { 'panel.inset': 'xs' };
  product.validation = 'strict';
  expect(() => agent(product,ctx)).toThrow(/override/);
  product.validation = 'extended';
  expect(agent(product,ctx).validation.issues[0].warning).toBe(true);
  product.layoutPresets.compactPanel.extends = 'compactPanel';
  expect(() => agent(product,ctx)).toThrow(/Circular/);
  delete product.layoutPresets;
  expect(validate(product,ctx).some(i => i.code === 'property')).toBe(true);
});

it('extracts a self-contained subtree as a shared reference and guards external bindings', () => {
  const product = emptyProduct();
  const d = promote(product, newComponent('loginForm'));
  expect(() => extractPart(d, 'actions', product)).toThrow(/events/);
  extractPart(d, 'header', product);
  const nested = d.parts.find(p => p.id === 'header')!.component;
  expect(product.definitions[nested].parts.map(p => p.id)).toEqual(['header','heading','description']);
  expect(d.parts.some(p => p.id === 'heading')).toBe(false);
  expect(validate(product,ctx)).toEqual([]);
  expect(unpack(pack(product))).toEqual(product);
});

it('keeps structural roles independent of the origin of a template and its patterns', () => {
  const product = emptyProduct();
  const form = componentOrigin({ kit: 'loginForm' }, product, product);
  expect(form.kind).toBe('Source');
  expect(form.structure).toEqual(['Template', 'Composite']);
  expect(componentOrigin({ kit: 'stack' }, product, product).structure).toContain('Layout');
  const d = promote(product, newComponent('loginForm'));
  d.pattern = true;
  const pattern = componentOrigin({ definition: d.id }, product, product);
  expect(pattern.structure).toEqual(['Pattern', 'Composite']);
  expect(pattern.overrides).toBe(0);
});
