import { describe, expect, it } from 'vitest';
import { defaultTheme } from '@alma-tokens/ds-vue/theme';
import type { ProductScene } from '../src/theme/editor/workbench/catalog/canvasContract';
import { newSection, productCatalog, stateColumns } from '../src/theme/editor/workbench/product/axes';
import { createItem, type BrandItem } from '../src/theme/editor/workbench/product/brand';
import { examples } from '../src/theme/editor/workbench/product/contracts/examples';
import { resolve } from '../src/theme/editor/workbench/product/contracts/resolve';
import { matrixIndex, matrixPage } from '../src/theme/editor/workbench/product/stateMatrices';

function scene(...items: BrandItem[]): ProductScene {
  return {
    title: 'Product', selected: items[0]?.id ?? '', interactive: false, reveal: 0, colors: [],
    sheets: items.map((item, i) => ({ id: String(i), title: 'Sheet ' + i, sections: [newSection(item, { column: 0, row: 0 })] })),
    matrix: { variant: 0, columns: stateColumns },
  };
}
const index = (product: ProductScene, sheet?: string) => matrixIndex(product, defaultTheme.components, sheet);

describe('Used component state matrices', () => {
  it('renders nested sizes only on the matching parent rows', () => {
    const item = createItem('button', { size: ['sm', 'md', 'lg'] });
    item.slots = { leading: { component: 'button', name: 'Action', props: { size: 'sm', intent: 'action' },
      sizeOverrides: [{ when: { size: 'lg' }, size: 'md' }] } };
    const { matrices } = index(scene(item));
    const rows = (key: string) => matrixPage(matrices.find(matrix => matrix.key === key)!, 0, 10);
    expect(rows('Button.accent').map(row => row.slots!.leading)).toMatchObject([
      { props: { size: 'sm' } }, { props: { size: 'sm' } }, { props: { size: 'md' } },
    ]);
    expect(rows('Button.action').map(row => row.props.size)).toEqual(['sm', 'md']);
  });

  it('uses only public preview states and keeps unrelated flags independent', () => {
    const states = ['Default', 'Hover', 'Pressed', 'Focused', 'Selected', 'Disabled'];
    expect(stateColumns.button?.map(col => col.label)).toEqual(states);
    expect(stateColumns.iconButton?.map(col => col.label)).toEqual(states);
    expect(stateColumns.checkbox?.map(col => col.label)).toEqual(['Default', 'Checked', 'Disabled']);
    expect(stateColumns.input?.find(col => col.label === 'Invalid')?.props).toMatchObject({ invalid: true, success: false });
    expect(stateColumns.tab?.map(col => col.label)).toEqual(['Default', 'Hover', 'Disabled']);
    expect(stateColumns.card).toBeUndefined();
  });

  it('groups only used intents, selects the clicked one and ignores legacy state axes', () => {
    const item = createItem('button', { size: ['md', 'lg'], intent: ['accent', 'danger'], state: ['default', 'disabled'] });
    const product = scene(item, createItem('button', {}));
    product.matrix!.variant = 2;
    product.defaults = { button: { intent: 'success', size: 'xl' } };
    const result = index(product);
    expect(result.preferred).toBe('Button.danger');
    expect(result.matrices.map(m => [m.key, m.count])).toEqual([['Button.accent', 2], ['Button.danger', 2], ['Button.success', 1]]);
    expect(matrixPage(result.matrices[0], 0, 12).map(row => row.props.size)).toEqual(['md', 'lg']);
    expect(matrixPage(result.matrices[2], 0, 12)[0].props.size).toBe('xl');
    expect(item.axes.state).toEqual(['default', 'disabled']);
    expect(index(product, '1').matrices.map(m => m.key)).toEqual(['Button.success']);
    product.sheets.splice(0, 1);
    expect(index(product).matrices.map(m => m.key)).toEqual(['Button.success']);
    expect(index(scene()).matrices).toHaveLength(0);
  });

  it('follows Card children, nested slots and Field control sizes to the owning layer', () => {
    const card = createItem('card', {});
    card.parts = { footer: [{ id: 'buy', component: 'button', name: 'Buy', props: { intent: 'accent' },
      slots: { leading: { component: 'icon', props: {}, name: 'play' } } }] };
    const field = createItem('field', { size: ['sm', 'lg'] });
    const result = index(scene(card, field));
    expect(result.matrices.map(row => row.key)).toEqual(['Button.accent', 'Icon', 'Input.primary']);
    expect(result.matrices[1].uses[0].source.id).toBe(card.id);
    expect(result.matrices[1].uses[0].icon?.name).toBe('play');
    expect(matrixPage(result.matrices[2], 0, 12).map(row => row.props.size)).toEqual(['sm', 'lg']);
  });

  it('tracks each sibling in the same slot, including repeated component types', () => {
    const item = createItem('button', { intent: ['accent'] });
    item.slots = { trailing: [
      { component: 'icon', props: {}, name: 'play' },
      { component: 'button', id: 'delete', props: { intent: 'danger' }, name: 'Delete' },
      { component: 'icon', id: 'check', props: {}, name: 'check' },
    ] };
    const { matrices } = index(scene(item));
    expect(matrices.map(m => m.key)).toEqual(['Button.accent', 'Icon', 'Button.danger']);
    expect(matrices[1].uses.map(use => use.icon?.name)).toEqual(['play', 'check']);
  });

  it('includes only mounted composition parts, including conditional slots', () => {
    const p = examples();
    const item = { ...createItem('input', {}), definitionId: 'searchBar' };
    const product = scene(item);
    product.definitions = p.definitions;
    const render = (hasValue: boolean) => {
      product.instances = { [item.id]: resolve(p, { catalog: productCatalog, variants: {}, dimensions: {} }, 'searchBar', { state: { hasValue } }) };
      return index(product).matrices.find(m => m.component === 'iconButton');
    };
    expect(render(false)).toBeUndefined();
    expect(render(true)?.uses[0].node?.label).toBe('Clear search');
  });

  it('brings the selected set into view without changing the saved order', () => {
    const product = scene(createItem('button', { size: ['sm'] }), createItem('button', { size: ['xl'] }));
    product.selected = product.sheets[1].sections[0].groups[0].items[0].id;
    expect(matrixPage(index(product).matrices[0], 0, 1)[0].props.size).toBe('xl');
    expect(product.sheets[0].sections[0].groups[0].items[0].axes.size).toEqual(['sm']);
  });

  it('pages across authored sets without crossing their axes', () => {
    const result = index(scene(createItem('button', { size: ['sm','md','lg'], treatment: ['solid','subtle'] }),
      createItem('button', { size: ['xl'], treatment: ['transparent'] })));
    expect(result.matrices[0].count).toBe(7);
    expect(matrixPage(result.matrices[0], 5, 2).map(row => row.props)).toMatchObject([
      { size: 'lg', treatment: 'subtle' }, { size: 'xl', treatment: 'transparent' },
    ]);
  });
});
