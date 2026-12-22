import { expect, it } from 'vitest';
import type { CatalogId } from '../src/theme/editor/workbench/catalog/entries';
import { componentOrigin, matchesOrigin } from '../src/theme/editor/workbench/componentOrigin';
import { copy, definition, emptyProduct, mergeLayer, type Product } from '../src/theme/editor/workbench/product/contracts/model';
import { part } from '../src/theme/editor/workbench/product/contracts/examples';

const read = (p: Product, id: string) => componentOrigin({ definition: id }, p, mergeLayer(p));

it('reads wrapper roots, repeated children and overrides from the kit manifest', () => {
  const p = emptyProduct();
  const layer = mergeLayer(p);
  const kit = (id: CatalogId) => componentOrigin({ kit: id }, p, layer);
  expect(kit('button')).toMatchObject({ kind: 'Source', composite: false });
  expect(kit('inputGroup')).toMatchObject({ kind: 'Alias', source: { kit: 'input' } });
  expect(kit('inputOTP').composite).toBe(true);
  expect(kit('iconButton')).toMatchObject({ kind: 'Derived', composite: true, source: { kit: 'button' } });
  expect(kit('splitButton')).toMatchObject({ kind: 'Source', composite: true });
  expect(kit('inputStepper').composite).toBe(true);
  expect(componentOrigin({ kit: 'button' }, p, layer, { button: { slots: { leading: { component: 'icon' } } } }).composite).toBe(true);
});

it('traces product aliases without counting inherited fields or changing the model', () => {
  const p = emptyProduct();
  p.definitions.base = definition('base', 'My base', [part('root', 'button')]);
  p.definitions.base.locks['root.intent'] = 'value';
  p.overrides.base = { 'root.intent': 'accent' };
  p.definitions.middle = definition('middle', 'First', [part('only', 'base')]);
  p.definitions.leaf = definition('leaf', 'Second', [part('only', 'middle')]);
  expect(read(p, 'leaf')).toMatchObject({ kind: 'Alias', source: { definition: 'middle' },
    chain: ['Second', 'First', 'My base', 'Button'], overrides: 0 });
  p.overrides.leaf = { 'only.size': 'sm' };
  const before = copy(p);
  expect(read(p, 'leaf')).toMatchObject({ kind: 'Derived', overrides: 1 });
  expect(p).toEqual(before);
});

it('counts only local edits to snapshots and keeps composition independent of origin', () => {
  const p = emptyProduct();
  const base = definition('kit-button', 'Actions', [part('root', 'button')]);
  base.kitOwner = 'button';
  base.privateProps = ['root.state'];
  p.definitions[base.id] = base;
  p.definitions.derived = { ...copy(base), id: 'derived', kitOwner: undefined, name: 'Save',
    inheritedApi: base.id, parts: [...base.parts, part('glyph', 'icon')] };
  p.overrides[base.id] = { 'root.size': 'md' };
  p.overrides.derived = { 'root.size': 'md' };
  expect(read(p, 'derived')).toMatchObject({ kind: 'Alias', composite: true, overrides: 0 });
  p.overrides.derived['root.size'] = 'lg';
  const info = read(p, 'derived');
  expect(info.overrides).toBe(1);
  expect(matchesOrigin(info, 'Derived')).toBe(true);
  expect(matchesOrigin(info, 'Composite')).toBe(true);
  expect(matchesOrigin(info, 'Source')).toBe(false);
});

it('resolves pinned layers and terminates broken chains', () => {
  const p = emptyProduct();
  p.extends = { ...p.base, definitions: { x: definition('x', 'Parent', [part('root', 'button')]) },
    defaults: {}, overrides: { x: { 'root.size': 'sm' } } };
  expect(read(p, 'x')).toMatchObject({ kind: 'Alias', overrides: 0, source: { definition: 'x', pinned: true } });
  p.overrides.x = { 'root.size': 'lg' };
  expect(read(p, 'x')).toMatchObject({ kind: 'Derived', overrides: 1 });
  p.definitions.a = definition('a', 'A', [part('root', 'b')]);
  expect(read(p, 'a').source).toBeUndefined();
  p.definitions.b = definition('b', 'B', [part('root', 'a')]);
  expect(read(p, 'a').chain.at(-1)).toBe('Circular reference');
  expect(read(p, 'a').source).toBeUndefined();
});
