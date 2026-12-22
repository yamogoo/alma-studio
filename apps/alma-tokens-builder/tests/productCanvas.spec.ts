import { describe, expect, it } from 'vitest';
import {
  appendCardChild, compositionRows, partsOf, type BrandItem, brandMarkdown, createItem, liveItem, projectSheets, orderedSections, type BrandSection, setValues, slotList, variantAt, variantCount,
} from '../src/theme/editor/workbench/product/brand';

import { moveSection, nextCell, pitch, sectionGrid } from '../src/theme/editor/workbench/product/grid';
import { catalogEntries } from '../src/theme/editor/workbench/catalog/entries';
import { guidance } from '../src/theme/editor/workbench/product/guidance';
import { changeComponent, componentEditor } from '../src/theme/editor/workbench/product/canvasEditing';

describe('Visual component editing', () => {
  const card = (): BrandItem => ({
    ...createItem('card', {}),
    parts: { content: [
      { id: 'title', component: 'text', name: 'Heading', props: { variant: 'title-md' } },
      { id: 'save', component: 'button', name: 'Save', props: { size: 'md' }, slots: {
        trailing: [
          { component: 'icon', name: 'check', props: { size: 16 } },
          { component: 'button', id: 'second', name: 'Options', props: { size: 'sm' } },
        ],
      } },
    ] },
  });
  const title = { path: [{ child: 'title' }], variant: 0 };
  const icon = { path: [{ child: 'save' }, { slot: 'trailing' }], variant: 0 };
  it('limits corner drags to the current type style or icon size scale', () => {
    const item = card();
    expect(componentEditor(item, title)?.resize).toEqual({ key: 'variant', steps: ['title-sm', 'title-md', 'title-lg'], index: 1 });
    const pixels = componentEditor(item, icon)?.resize;
    expect(pixels?.steps[pixels.index]).toBe(16);
    expect(pixels?.steps.every(step => typeof step === 'number')).toBe(true);
    expect(componentEditor(item, icon)?.text).toBeUndefined();
  });
  it('preserves siblings and implicit slot addresses when moving and styling a nested button', () => {
    const item = card();
    const moved = changeComponent(item, icon, { kind: 'reorder', offset: 1 });
    const selected = { ...icon, path: [{ child: 'save' }, { slot: 'trailing', id: 'second' }] };
    const styled = changeComponent(moved, selected, { kind: 'axis', key: 'intent', value: 'debug' });
    const children = (row: BrandItem) => slotList(row.parts?.content?.[1].slots?.trailing);
    expect(children(styled)[0].props).toEqual({ size: 'sm', intent: 'debug', prominence: 'high' });
    expect(children(styled)[1]).toBe(children(item)[0]);
    expect(children(item)[1].props).toEqual({ size: 'sm' });
    expect(componentEditor(styled, icon)?.siblings).toEqual({ count: 2, index: 1 });
    expect(changeComponent(styled, icon, { kind: 'reorder', offset: 1 })).toBe(styled);
  });
  it('ignores stale targets, invalid axes, blank labels and contract instances', () => {
    const item = card();
    const rename = { kind: 'name' as const, value: 'New' };
    expect(changeComponent(item, { path: [{ child: 'gone' }] }, rename)).toBe(item);
    expect(changeComponent(item, { ...title, variant: 2 }, rename)).toBe(item);
    expect(changeComponent(item, title, { kind: 'axis', key: 'color', value: 'bogus' })).toBe(item);
    expect(changeComponent(item, title, { kind: 'name', value: '  ' })).toBe(item);
    expect(changeComponent(item, icon, rename)).toBe(item);
    expect(componentEditor({ ...item, definitionId: 'shared' }, title)).toBeUndefined();
  });
});

describe('Product DS sets', () => {
  it('enumerates independent axes in display order and preserves prop types', () => {
    const axes = { size: ['sm', 'md', 'lg'], intent: ['accent', 'action'], disabled: [false, true] };
    expect(variantCount(axes)).toBe(12);
    expect(variantAt(axes, 4).props).toEqual({ size: 'md', intent: 'action', disabled: false });
    expect(variantAt(axes, 11).props).toEqual({ size: 'lg', intent: 'action', disabled: true });
    expect(variantAt({ size: [24] }, 0).props.size).toBe(24);
    expect(variantCount({})).toBe(1);
  });

  it('renders legacy state matrices as one interactive example per visual variant without changing the document', () => {
    const item = {
      ...createItem('button', { size: ['sm', 'md'], state: ['hover', 'disabled'], intent: ['accent'] }),
      slots: { trailing: { component: 'toggle' as const, name: 'Grid', props: { modelValue: true, size: 'sm', disabled: true } } },
    };
    const live = liveItem(item);
    expect(variantCount(live.axes)).toBe(2);
    expect(live.axes).toEqual({ size: ['sm', 'md'], intent: ['accent'] });
    expect(slotList(live.slots?.trailing)[0].props).toEqual({ size: 'sm' });
    expect(item.axes.state).toEqual(['hover', 'disabled']);
    expect(item.slots.trailing.props.modelValue).toBe(true);
  });

  it('keeps a legacy card slot editable and appends children without mutating earlier snapshots', () => {
    const legacy: BrandItem = { ...createItem('card', {}), slots: {
      default: { component: 'text', name: 'Current title', props: { variant: 'title-sm' } },
    } };
    const child = { id: 'nested', component: 'card' as const, name: 'Nested', props: {} };
    const first = appendCardChild(legacy, [], 'content', child);
    const next = appendCardChild(first, [{ child: 'nested' }], 'footer', {
      id: 'save', component: 'button', name: 'Save', props: { disabled: true, size: 'sm' },
      slots: { leading: { component: 'icon', name: 'check', props: { size: 16 } } },
    });
    expect(legacy.parts).toBeUndefined();
    expect(partsOf(legacy).content?.[0].name).toBe('Current title');
    expect(first.parts?.content?.[1].parts).toBeUndefined();
    expect(next.slots).toBeUndefined();
    expect(compositionRows(next).map(row => row.label)).toEqual(['CardContent', 'Text', 'Card', 'CardFooter', 'Button', 'leading slot']);
    const live = liveItem(next).parts!.content![1].parts!.footer![0];
    expect(live.props).toEqual({ size: 'sm' });
    expect(slotList(live.slots?.leading)[0].props).toEqual({ size: 16 });
    expect(next.parts!.content![1].parts!.footer![0].props.disabled).toBe(true);
    expect(appendCardChild(first, [{ child: 'missing' }], 'content', child)).toBe(first);
  });

  it('applies constraints without changing the prior snapshot or sibling set', () => {
    const button = createItem('button', { prominence: ['medium'] });
    const debug = setValues(button, 'intent', ['debug']);
    expect(debug.axes.prominence).toEqual(['high']);
    expect(setValues(debug, 'prominence', ['low']).axes.prominence).toEqual(['high']);
    expect(button.axes).toEqual({ prominence: ['medium'] });
    const input = createItem('input', { invalid: [true] });
    const success = setValues(input, 'success', [true]);
    expect(success.axes).toEqual({ success: [true] });
    expect(setValues(success, 'success', []).axes).toEqual({});
  });

  it('keeps different guidance on two sets of one component and escapes Markdown', () => {
    const one = { ...createItem('button', { size: ['sm', 'md'] }), annotation: '<label>\n# Usage' };
    const two = { ...one, name: 'Cancel', id: 'second', annotation: 'Вторичное действие' };
    const groups = [one, two].map(item => ({ id: 'group-' + item.id, title: item.name, description: '', items: [item] }));
    const section = { id: 'section', title: 'Button', description: 'Choose an action', column: 1, row: 0, groups };
    const sheet = { id: 'sheet', title: 'Actions', sections: [section] };
    const markdown = brandMarkdown('Example', [sheet]);
    expect(markdown).toContain('## Actions');
    expect(markdown).toContain('### Button');
    expect(markdown).toContain('#### Cancel');
    expect(markdown).toContain('&lt;label\\>  \n\\# Usage');
    expect(markdown).toContain('Вторичное действие');
    expect(markdown).toContain('`sm`, `md`');
    expect(brandMarkdown('Example', [{ ...sheet, sections: [{ ...section, groups: [groups[0]] }] }])).not.toContain('Вторичное действие');
  });
});

describe('Product DS grid', () => {
  const section = (id: string, column: number, row: number): BrandSection =>
    ({ id, column, row, title: id, description: '', groups: [] });
  const sections = [section('b', 1, 0), section('a', 0, 0), section('c', 0, 1), section('d', 1, 1)];

  it('opens the kit alongside the early Product board only once and preserves intentional removals', () => {
    const saved = { id: 'sheet-main', title: 'Product', sections };
    const actions = { id: 'sheet-actions', title: 'Actions', sections: [] };
    const kit = { version: 3 as const, sheets: [actions] };
    const existing = { version: 3 as const, sheets: [saved] };
    const merged = projectSheets(existing, kit);
    expect(merged).toEqual([actions, saved]);
    expect(merged[1]).toBe(saved);
    expect(projectSheets({ version: 3, sheets: merged }, kit)).toEqual(merged);
    expect(projectSheets({ ...existing, kitRevision: 1 }, kit)).toEqual([saved]);
    expect(projectSheets(undefined, kit)).toBe(kit.sheets);
  });

  it('aligns every row below its tallest section and snaps back to grid coordinates', () => {
    const heights = new Map([['a', 350], ['b', 590], ['c', 250], ['d', 180]]);
    const grid = sectionGrid(sections, heights);
    expect(grid.position(sections[2])).toEqual({ x: 0, y: 630 });
    expect(grid.position(sections[3])).toEqual({ x: pitch, y: 630 });
    expect(grid.snap(pitch - 8, 625)).toEqual({ column: 1, row: 1 });
    heights.set('a', 800);
    expect(sectionGrid(sections, heights).position(sections[3]).y).toBe(840);
    expect(orderedSections(sections).map(section => section.id)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('makes room for component variants without overriding an explicit width', () => {
    const first = section('component', 0, 0);
    first.groups = [{ id: 'g', title: 'Preview', description: '', items: [{ ...createItem('button', {}), definitionId: 'save' }] }];
    const neighbor = section('adjacent', 1, 0);
    const position = () => sectionGrid([first, neighbor], new Map()).position(neighbor).x;
    expect(position()).toBe(624 + 40);
    first.width = 448;
    expect(position()).toBe(448 + 40);
  });

  it('fits each column to its widest frame and honors a fixed height over an older measurement', () => {
    const frames = [
      { ...section('a', 0, 0), width: 640, height: 300 },
      { ...section('b', 1, 0), width: 320 },
      section('c', 0, 1),
    ];
    const grid = sectionGrid(frames, new Map([['a', 590], ['b', 250]]));
    expect(grid.position(frames[1])).toEqual({ x: 680, y: 0 });
    expect(grid.position(frames[2])).toEqual({ x: 0, y: 340 });
    expect(grid.position({ column: 2, row: 1 })).toEqual({ x: 1040, y: 340 });
    for (const index of [-5, -1, 0, 1, 2, 8]) {
      const cell = { column: index, row: index };
      const { x, y } = grid.position(cell);
      expect(grid.snap(x, y)).toEqual(cell);
    }
    expect(moveSection(frames, 'a', frames[1])[0]).toMatchObject({ column: 1, width: 640, height: 300 });
  });

  it('swaps occupied cells and leaves the previous snapshot intact', () => {
    const moved = moveSection(sections, 'b', { column: 0, row: 1 });
    expect(moved[0]).toMatchObject({ id: 'b', column: 0, row: 1 });
    expect(moved[2]).toMatchObject({ id: 'c', column: 1, row: 0 });
    expect(sections[0]).toMatchObject({ id: 'b', column: 1, row: 0 });
    expect(nextCell(sections, { column: 1, row: 0 })).toEqual({ column: 1, row: 2 });
    expect(nextCell(sections)).toEqual({ column: 0, row: 2 });
  });

  it('has editable usage guidance for every catalog component', () => {
    for (const entry of catalogEntries) expect(guidance[entry.name].trim().length).toBeGreaterThan(20);
  });
});
