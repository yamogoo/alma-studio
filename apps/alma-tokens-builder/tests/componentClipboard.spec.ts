import { describe, expect, it } from 'vitest';
import { newComponent, newSection, newSlot, productCatalog, readProduct } from '../src/theme/editor/workbench/product/axes';
import { appendCardChild, componentAt, liveItem, removeChild, setSlot, slotList, slotStep, variantAt, variantCount } from '../src/theme/editor/workbench/product/brand';
import { pasteInSlot, pasteItem, pasteSlot, replaceVariant, selectedClip, withoutVariant } from '../src/theme/editor/workbench/product/clipboard';
import { compositionClip, pasteIntoComposition, promote } from '../src/theme/editor/workbench/product/contracts/canvas';
import { copy, emptyProduct, type Context } from '../src/theme/editor/workbench/product/contracts/model';
import { appendSlots } from '../src/theme/editor/workbench/product/slots';
import { setSlotSize, slotScope } from '../src/theme/editor/workbench/product/slotSize';
import { resolve } from '../src/theme/editor/workbench/product/contracts/resolve';

const ctx: Context = { catalog: productCatalog, dimensions: {}, variants: {} };
function buttonClip() {
  const item = newComponent('button');
  item.name = 'Save changes';
  item.annotation = 'Use once per form';
  item.axes = { size: ['sm', 'lg'], intent: ['accent'] };
  item.slots = { leading: { ...newSlot('icon'), name: 'play' } };
  return { item, variant: 1 };
}

describe('Product component clipboard', () => {
  it('keeps nested sizes on the selected combination through reorder, clipboard and Product JSON', () => {
    const item = buttonClip().item;
    item.axes = { size: ['md', 'lg', 'xl'], state: ['disabled', 'hover'], intent: ['accent', 'neutral'] };
    const split = newSlot('splitButton');
    const sibling = { ...newSlot('button'), id: 'second' };
    const changed = setSlotSize(split, slotScope(item.axes, 5), 'md');
    item.slots = { leading: [changed, sibling] };
    expect(changed.sizeOverrides).toEqual([{ when: { size: 'xl', intent: 'neutral' }, size: 'md' }]);
    expect(split.props.size).toBe('sm');
    expect(selectedClip(item, {}).item).toEqual(item);
    const copySize = (variant: number, id?: string) =>
      selectedClip(item, { variant, path: [slotStep('leading', id)] }).item.axes.size;
    expect(copySize(5)).toEqual(['md']);
    expect(copySize(5, 'second')).toEqual(['sm']);
    expect(copySize(2)).toEqual(['sm']);
    item.axes.size.reverse();
    expect(copySize(3)).toEqual(['md']);
    expect(copySize(5)).toEqual(['sm']);
    const single = selectedClip(item, { variant: 3 }).item;
    expect(slotList(single.slots!.leading)[0].props.size).toBe('md');
    expect(slotList(single.slots!.leading)[0].sizeOverrides).toBeUndefined();
    const json = () => JSON.stringify({ format: 'alma.product', version: 3, sheets: [
      { id: 'sheet', title: 'Actions', sections: [newSection(item, { column: 0, row: 0 })] },
    ] });
    expect(readProduct(json()).sheets[0].sections[0].groups[0].items[0]).toEqual(item);
    changed.sizeOverrides![0].size = 'bogus';
    expect(() => readProduct(json())).toThrow(/slot size/);
  });

  it('allows Inherit on one nested Field control and resets the override when editing the set', () => {
    const item = newComponent('field');
    item.axes = { size: ['sm', 'lg'] };
    const input = newSlot('input');
    const control = setSlotSize(input, slotScope(item.axes, 1), undefined);
    item.slots = { default: control };
    const path = [{ slot: 'default' }];
    expect(selectedClip(item, { variant: 0, path }).item.axes.size).toEqual(['sm']);
    expect(selectedClip(item, { variant: 1, path }).item.axes.size).toEqual(['lg']);
    expect(setSlotSize(control, slotScope(item.axes, 1), 'sm')).toEqual(input);
    expect(setSlotSize(control, undefined, 'md').sizeOverrides).toBeUndefined();
  });

  it('cuts a single displayed combination while preserving its siblings and legacy settings', () => {
    const item = buttonClip().item;
    item.axes.intent.push('neutral');
    item.axes.state = ['disabled', 'focused'];
    const source = selectedClip(item, { variant: 1 });
    expect(source.item.axes).toEqual({ size: ['lg'], intent: ['accent'], state: ['disabled', 'focused'] });
    expect(selectedClip(item, {}).item).toEqual(item);
    const remaining = withoutVariant(item, 1);
    expect(new Set(remaining.map(row => row.id)).size).toBe(2);
    expect(remaining[0].id).toBe(item.id);
    expect(remaining.flatMap(row => {
      const { axes } = liveItem(row);
      return Array.from({ length: variantCount(axes) }, (_, i) => variantAt(axes, i).props);
    })).toEqual([{ size: 'sm', intent: 'accent' }, { size: 'sm', intent: 'neutral' }, { size: 'lg', intent: 'neutral' }]);
    expect(item.axes.size).toEqual(['sm', 'lg']);
    expect(remaining.every(row => row.annotation === item.annotation && row.axes.state.length === 2)).toBe(true);
    expect(() => selectedClip(item, { variant: 4 })).toThrow(/visible/);
  });

  it('can remove one assigned icon without removing other sizes or their icons', () => {
    const item = buttonClip().item;
    const result = replaceVariant(item, 1, removeChild(item, [{ slot: 'leading' }]));
    expect(result.rows).toHaveLength(2);
    expect(result.item.axes.size).toEqual(['lg']);
    expect(result.item.slots).toBeUndefined();
    expect(slotList(result.rows[0].slots!.leading)[0].name).toBe('play');
    expect(result.rows[0].axes.size).toEqual(['sm']);
    expect(new Set(result.rows.map(row => row.id)).size).toBe(2);
  });

  it('appends to a nested slot, moves one child and refuses stale paths', () => {
    const card = appendCardChild(newComponent('card'), [], 'footer', { id: 'save', ...pasteSlot(buttonClip()) });
    const owner = [{ child: 'save' }];
    const path = [...owner, { slot: 'leading' }];
    const glyph = selectedClip(card, { path });
    const empty = removeChild(card, path);
    expect(empty.parts!.footer![0].slots).toBeUndefined();
    expect(empty.parts!.footer![0].props.size).toBe('lg');
    expect(removeChild(empty, path)).toBe(empty);
    expect(() => selectedClip(empty, { path })).toThrow();
    const pair = pasteInSlot(card, owner, 'leading', glyph);
    const children = slotList(componentAt(pair, owner)!.slots!.leading);
    expect(children.map(child => child.name)).toEqual(['play', 'play']);
    expect(children[1].id).toBeTruthy();
    const second = [...owner, slotStep('leading', children[1].id)];
    expect(componentAt(pair, second)).toBe(children[1]);
    expect(componentAt(pair, path)).toBe(children[0]);
    expect(removeChild(pair, second)).toEqual(card);
    expect(componentAt(removeChild(pair, path), second)).toBe(children[1]);
    expect(() => pasteInSlot(card, second, 'default', glyph)).toThrow();
    const next = pasteInSlot(empty, owner, 'trailing', glyph);
    expect(next.parts!.footer![0].slots!.trailing).toEqual(card.parts!.footer![0].slots!.leading);
    expect(removeChild(next, owner).parts!.footer).toEqual([]);
    expect(pasteSlot(selectedClip(next, { path: owner }))).toMatchObject({
      component: 'button', slots: { trailing: { name: 'play' } }, props: { size: 'lg' },
    });
  });

  it('preserves independent typography and icon size through selection, composition and import', () => {
    const item = buttonClip().item;
    item.axes.typography = ['body-sm', 'label-md'];
    item.axes.iconSize = ['sm', 24];
    const single = selectedClip(item, { variant: 6 });
    expect(pasteSlot(single).props).toMatchObject({ size: 'sm', typography: 'label-md', iconSize: 24 });
    const p = emptyProduct();
    const def = promote(p, single.item);
    const tree = resolve(p, ctx, def.id);
    expect(tree.issues).toEqual([]);
    expect(tree.roots[0].props).toMatchObject({ typography: 'label-md', iconSize: 24 });
    const restored = compositionClip(p, ctx, def.id, 'root', false).clip;
    expect(pasteSlot(restored).props).toMatchObject({ typography: 'label-md', iconSize: 24 });
    const json = () => JSON.stringify({ format: 'alma.product', version: 3, sheets: [
      { id: 'sheet', title: 'Actions', sections: [newSection(item, { column: 0, row: 0 })] },
    ] });
    expect(readProduct(json()).sheets[0].sections[0].groups[0].items[0]).toEqual(item);
    item.axes.iconSize = [-1];
    expect(() => readProduct(json())).toThrow(/button.iconSize/);
    item.axes.typography = ['unsupported'];
    expect(() => readProduct(json())).toThrow(/button.typography/);
  });

  it('keeps identity and order through reordering, JSON import, promotion and extraction', () => {
    const item = buttonClip().item;
    item.slots = appendSlots(item, 'leading', [newSlot('button'), newSlot('icon')]);
    const [play, nested, check] = slotList(item.slots!.leading);
    const path = [slotStep('leading', check.id)];
    expect(new Set([play.id, nested.id, check.id]).size).toBe(3);
    item.slots = setSlot(item.slots, 'leading', [check, play, nested]);
    const json = () => JSON.stringify({ format: 'alma.product', version: 3, sheets: [
      { id: 'sheet', title: 'Actions', sections: [newSection(item, { column: 0, row: 0 })] },
    ] });
    const restored = readProduct(json()).sheets[0].sections[0].groups[0].items[0];
    expect(restored).toEqual(item);
    expect(selectedClip(restored, { path }).item.name).toBe('check');
    expect(selectedClip(restored, { path: [{ slot: 'leading' }] }).item.name).toBe('play');
    const p = emptyProduct();
    const d = promote(p, restored);
    const tree = resolve(p, ctx, d.id);
    expect(tree.issues).toEqual([]);
    expect(tree.roots[0].slots.leading).toMatchObject([{ glyph: 'check' }, { glyph: 'play' }, { component: 'button' }]);
    const { clip } = compositionClip(p, ctx, d.id, 'root', false);
    expect(slotList(clip.item.slots!.leading).map(row => row.name)).toEqual(['check', 'play', 'Button']);
    item.slots = { leading: [check, check] };
    expect(() => readProduct(json())).toThrow(/Duplicate slot child/);
    item.slots = { leading: [] };
    expect(() => readProduct(json())).toThrow(/component count/);
  });

  it('enforces single control and trigger contracts and validates every child before appending', () => {
    const field = newComponent('field');
    const button = newSlot('button');
    const icon = newSlot('icon');
    expect(() => appendSlots(field, 'default', [button, button])).toThrow();
    field.slots = appendSlots(field, 'default', [button]);
    expect(() => pasteInSlot(field, [], 'default', buttonClip())).toThrow();
    expect(() => appendSlots(newComponent('tooltip'), 'default', [button, button])).toThrow();
    expect(() => appendSlots(newComponent('buttonGroup'), 'default', [button, icon])).toThrow();
    const json = JSON.stringify({ format: 'alma.product', version: 3, sheets: [
      { id: 'sheet', title: 'Forms', sections: [newSection({ ...field, slots: { default: [button, button] } }, { column: 0, row: 0 })] },
    ] });
    expect(() => readProduct(json)).toThrow(/component count/);
  });

  it('resolves the inherited size of a field control for the clicked variant', () => {
    const item = newComponent('field');
    item.axes.size = ['sm', 'md', 'lg'];
    const clip = selectedClip(item, { variant: 2, path: [{ slot: 'default' }] });
    expect(clip.item.component).toBe('input');
    expect(clip.item.axes.size).toEqual(['lg']);
  });

  it('extracts an editable composition part without affecting its owner or locked parts', () => {
    const source = emptyProduct();
    const d = promote(source, newComponent('image'));
    const { product, id } = pasteIntoComposition(source, ctx, d.id, buttonClip());
    const result = compositionClip(product, ctx, d.id, id, true);
    expect(slotList(result.clip.item.slots!.leading)[0].name).toBe('play');
    expect(result.clip.item.axes.size).toEqual(['lg']);
    expect(result.product!.definitions[d.id].parts).toEqual(d.parts);
    expect(result.product!.definitions[d.id].slots).toEqual([]);
    expect(product.definitions[d.id].parts).toHaveLength(3);
    product.definitions[d.id].locks[id + '.size'] = 'value';
    expect(() => compositionClip(product, ctx, d.id, id, true)).toThrow(/depends/);
    expect(() => compositionClip(source, ctx, d.id, 'root', true)).toThrow(/last part/);
  });

  it('keeps all group variants and annotations, with independent settings on each paste', () => {
    const clip = buttonClip();
    const a = pasteItem(clip);
    const b = pasteItem(clip);
    expect(new Set([a.id, b.id, clip.item.id]).size).toBe(3);
    a.axes.size.pop();
    slotList(a.slots!.leading)[0].name = 'delete';
    expect(b).toEqual({ ...clip.item, id: b.id });
    expect(b.axes.size).toEqual(['sm', 'lg']);
    expect(slotList(b.slots!.leading)[0].name).toBe('play');
    expect(b.annotation).toBe('Use once per form');
    expect(pasteSlot(clip).props.size).toBe('lg');
  });

  it('rekeys all nested card children for repeated pastes and JSON import', () => {
    const card = newComponent('card');
    const item = appendCardChild(card, [], 'content', { id: 'save', ...pasteSlot(buttonClip()) });
    const clip = { item, variant: 0 };
    const first = appendCardChild(item, [], 'footer', { id: 'one', ...pasteSlot(clip) });
    const second = appendCardChild(first, [], 'footer', { id: 'two', ...pasteSlot(clip) });
    const json = JSON.stringify({ format: 'alma.product', version: 3, sheets: [
      { id: 'sheet', title: 'Cards', sections: [newSection(second, { column: 0, row: 0 })] },
    ] });
    expect(readProduct(json).sheets[0].sections[0].groups[0].items[0]).toEqual(second);
    expect(item.parts!.content![0].id).toBe('save');
  });

  it('adds only the clicked variant and its slots as editable parts, preserving earlier overrides', () => {
    const p = emptyProduct();
    const d = promote(p, newComponent('button'));
    const before = copy(p);
    const { product, id } = pasteIntoComposition(p, ctx, d.id, buttonClip());
    expect(p).toEqual(before);
    expect(product.overrides[d.id]).toMatchObject({ ...before.overrides[d.id], [id + '.size']: 'lg' });
    const tree = resolve(product, ctx, d.id);
    expect(tree.issues).toEqual([]);
    expect(tree.roots[1]).toMatchObject({ label: 'Save changes', slots: { leading: [{ glyph: 'play' }] } });
  });

  it('checks slot compatibility, capacity and recursive composition references before saving', () => {
    const p = emptyProduct();
    const d = promote(p, newComponent('field'));
    const slot = { id: 'default', target: 'content' } as const;
    const clip = buttonClip();
    expect(() => pasteIntoComposition(p, ctx, d.id, clip, slot)).toThrow(/full/);
    const icon = { item: newComponent('icon'), variant: 0 };
    expect(() => pasteIntoComposition(p, ctx, d.id, icon, slot)).toThrow(/does not accept/);
    const nested = { item: { ...clip.item, definitionId: d.id }, variant: 0 };
    expect(() => pasteIntoComposition(p, ctx, d.id, nested)).toThrow(/itself/);
    d.slots[0].content = [];
    const { product, id } = pasteIntoComposition(p, ctx, d.id, clip, slot);
    expect(product.definitions[d.id].slots[0].content).toEqual([id]);
    expect(resolve(product, ctx, d.id).roots[0].slots.default[0]).toMatchObject({ label: 'Save changes' });
  });
});
