import { describe, expect, it } from 'vitest';
import { newComponent, newFieldControl, newSection, newSlot, productCatalog, readProduct } from '../src/theme/editor/workbench/product/axes';
import { appendPart, promote } from '../src/theme/editor/workbench/product/contracts/canvas';
import { fieldSlots, slotsByComponent } from '../src/theme/editor/workbench/product/slots';
import { examples, part } from '../src/theme/editor/workbench/product/contracts/examples';
import { changeSource, expose, resetGroup } from '../src/theme/editor/workbench/product/contracts/commands';
import { resolve, resolvePublic } from '../src/theme/editor/workbench/product/contracts/resolve';
import { dependencies, choices } from '../src/theme/editor/workbench/product/contracts/rules';
import { agent, decisions, pack, unpack, validate } from '../src/theme/editor/workbench/product/contracts/document';
import { copy, definition, type Context, type Item, type Product } from '../src/theme/editor/workbench/product/contracts/model';

const token = 'component/default/archetypes/icon/size/md/size';
const ctx: Context = { catalog: productCatalog, dimensions: { [token]: 16 }, variants: {} };
const search = (p: Product, busy = false, hasValue = true) => resolve(p, ctx, 'searchBar', { state: { busy, hasValue } });
const codes = (p: Product) => validate(p, ctx).map(i => i.code);
const imported = (p: Product) => readProduct(JSON.stringify({ format: 'alma.product', version: 3,
  sheets: [{ id: 'sheet', title: 'Demo', sections: [] }], product: pack(p) }), ctx.dimensions).product!;
const icon = (size: string, treatment: string): Item => ({ id: 'action', component: 'iconButton', label: 'Add', glyph: 'check', props: { size, treatment } });

describe('Product contracts', () => {
  it('round trips fixed and automatic section sizes and rejects invalid dimensions', () => {
    const section = newSection(newComponent('card'), { column: 0, row: 0 });
    const read = (size: object) => readProduct(JSON.stringify({ format: 'alma.product', version: 3,
      sheets: [{ id: 'sheet', title: 'Cards', sections: [{ ...section, ...size }] }] })).sheets[0].sections[0];
    for (const size of [{}, { width: 640 }, { height: 320 }, { width: 650, height: 510 }]) {
      expect(read(size)).toEqual({ ...section, ...size });
    }
    for (const size of [{ width: 0 }, { height: -5 }, { width: '450px' }, { height: 200.5 }]) {
      expect(() => read(size)).toThrow('Invalid product section');
    }
  });

  it('exposes the Group default slot and all three layout axes', () => {
    const { axes, outlets } = productCatalog.group;
    expect(outlets.default).toEqual(expect.arrayContaining(['group', 'button', 'text']));
    expect(axes).toMatchObject({
      orientation: { initial: 'vertical', choices: expect.arrayContaining(['vertical', 'horizontal']) },
      gap: { initial: 'md', choices: expect.arrayContaining(['none', 'sm', 'md', 'lg']) },
      widthStrategy: { initial: 'fill', choices: expect.arrayContaining(['fill', 'auto']) },
    });
  });

  it('gives each added Field an independent default slot with a replaceable control', () => {
    const p = examples();
    const d = definition('account', 'Account');
    p.definitions.account = d;
    appendPart(d, part('email', 'field', 'Email'));
    appendPart(d, part('name', 'field', 'Name'));
    expect(validate(p, ctx)).toEqual([]);
    expect(d.slots.map(s => [s.owner, s.outlet])).toEqual([['email', 'default'], ['name', 'default']]);
    expect(resolve(p, ctx, d.id).roots.map(row => row.slots.default[0].component)).toEqual(['input', 'input']);
  });

  it('normalizes the old Input treatment in Product defaults and part overrides', () => {
    const p = examples();
    p.defaults.input.treatment = 'opaque';
    const def = promote(p, newComponent('input'));
    p.overrides[def.id] = { 'root.treatment': 'opaque', 'root.intent': 'plain' };
    const restored = imported(p);
    expect(restored.defaults.input.treatment).toBe('solid');
    expect(restored.overrides[def.id]['root.treatment']).toBe('transparent');
  });

  it('keeps Field content in its public Vue slot, including on older sets and inside cards', () => {
    expect(slotsByComponent.get('field')).toMatchObject([{ key: 'default', managed: false }]);
    expect(productCatalog.field.outlets.default).toEqual(expect.arrayContaining(['input', 'button', 'switch']));
    expect(productCatalog.field.axes).toEqual({});
    const field = newComponent('field');
    expect(field.slots?.default.component).toBe('input');
    expect(newSlot('field').slots).toEqual(field.slots);
    const legacy = { ...field, slots: undefined, axes: { size: ['lg'], treatment: ['opaque'] } };
    const p = examples();
    const def = promote(p, legacy);
    expect(validate(p, ctx)).toEqual([]);
    const instance = resolve(imported(p), ctx, def.id);
    expect(instance.roots).toMatchObject([{ component: 'field', label: field.name, props: {},
      slots: { default: [{ component: 'input', props: { size: 'lg', treatment: 'solid' } }] } }]);
    const swapped = resolve(p, ctx, def.id, { slots: { default: [{ id: 'pick', component: 'button', label: 'Choose file' }] } });
    expect(swapped.issues).toEqual([]);
    expect(swapped.roots[0].slots.default).toMatchObject([{ component: 'button', label: 'Choose file' }]);
    expect(legacy.slots).toBeUndefined();
  });

  it('applies compatible sizes to Field children and preserves nested slots across Product JSON', () => {
    const field = newComponent('field');
    const button = newFieldControl('button');
    button.slots = { leading: newSlot('icon') };
    field.slots = { default: button };
    field.axes = { size: ['sm', 'lg'], intent: ['plain'], treatment: ['opaque'] };
    const child = fieldSlots(field.slots, { size: 'lg', intent: 'plain', treatment: 'opaque' }).default;
    expect(child.props).toMatchObject({ size: 'lg', intent: 'accent', treatment: 'solid' });
    expect(button.props.size).toBeUndefined();
    button.props.size = 'xl';
    expect(fieldSlots(field.slots, { size: 'sm' }).default.props.size).toBe('xl');
    const brand = readProduct(JSON.stringify({ format: 'alma.product', version: 1, items: [{ ...field, x: 0, y: 0 }] }));
    const restored = brand.sheets[0].sections[0].groups[0].items[0];
    expect(restored).toEqual({ ...field, axes: { ...field.axes, treatment: ['transparent'] } });
    const p = examples();
    const def = promote(p, restored);
    expect(validate(p, ctx)).toEqual([]);
    expect(resolve(p, ctx, def.id).roots[0].slots.default).toMatchObject([
      { component: 'button', props: { size: 'xl' }, slots: { leading: [{ component: 'icon' }] } },
    ]);
  });

  it('uses real slot metadata and typed component defaults', () => {
    const p = examples();
    expect(validate(p, ctx)).toEqual([]);
    for (const [size, mapped] of [['sm','xs'],['md','sm'],['lg','md']]) {
      const result = resolve(p, ctx, 'searchBar', { props: { size }, state: { hasValue: true } });
      expect(result.values['field.size']).toBe(size);
      expect(result.roots[0].slots['trailing-slot'][0].props.size).toBe(mapped);
    }
    const d = p.definitions.searchBar;
    d.parts[0].name = 'Renamed';
    d.parts.reverse();
    expect(search(p).values['field.size']).toBe('md');
    expect(dependencies(d, 'size')).toContain('clearAction.size');
    delete d.facets.size;
    expect(codes(p)).toContain('reference');
  });
  it('rejects maps, domains, competing sources and cycles even when absent', () => {
    const p = examples(), d = p.definitions.searchBar;
    const b = d.bindings['clearAction.size'];
    b.map!.pop();
    expect(codes(p)).toContain('map');
    b.fallback = 'sm';
    expect(codes(p)).not.toContain('map');
    d.bindings['field.size'] = { source: 'busy' };
    expect(codes(p)).toEqual(expect.arrayContaining(['source', 'type']));
    delete d.bindings['field.size'];
    d.bindings['clearAction.size'] = { source: 'progress.size', fallback: 'sm' };
    d.bindings['progress.size'] = { source: 'clearAction.size' };
    expect(codes(p)).toContain('presence');
    expect(search(p).issues.find(i => i.code === 'cycle')?.chain.join(' → ')).toContain('clearAction.size → progress.size → clearAction.size');
  });
  it('preserves equal defaults, false, zero and live references across reset and exchange', () => {
    const p = imported(examples());
    p.defaults.input.treatment = 'solid';
    expect(search(p).values.appearance).toBe('subtle');
    expect(resolve(p, ctx, 'searchBar', { props: { appearance: 'solid', clearable: false } }).values).toMatchObject({ 'field.treatment': 'solid', clearable: false });
    changeSource(p, 'searchBar', 'field.treatment', { op: 'reset' });
    expect(search(p).values.appearance).toBe('solid');
    changeSource(p, 'searchBar', 'searchGlyph.size', { op: 'set', value: 0 });
    expect(search(imported(p)).values['searchGlyph.size']).toBe(0);
    p.defaults.icon = { size: { token } };
    changeSource(p, 'searchBar', 'searchGlyph.size', { op: 'reset' });
    changeSource(p, 'searchBar', 'searchGlyph.size', { op: 'lock', inherited: { token } });
    expect(resolve(p, { ...ctx, dimensions: { [token]: 24 } }, 'searchBar').values['searchGlyph.size']).toBe(24);
    expect(resolve(p, { ...ctx, dimensions: {} }, 'searchBar').issues.some(i => i.code === 'token')).toBe(true);
  });
  it('locks links independently and only clears owned records', () => {
    const p = examples(), id = 'searchBar', key = 'clearAction.treatment';
    expect(() => changeSource(p, id, key, { op: 'reset' })).toThrow();
    changeSource(p, id, 'clearAction.size', { op: 'lock' });
    expect(resolve(p, ctx, id, { props: { size: 'lg' } }).values['clearAction.size']).toBe('md');
    expect(resetGroup(p, id, 'clearAction')).toBe(1);
    changeSource(p, id, key, { op: 'unlock' });
    expect(p.overrides[id][key]).toBe('transparent');
    expect(resetGroup(p, id, 'clearAction')).toBe(0);
    expect(p.definitions[id].bindings['clearAction.size']).toBeTruthy();
    expect(() => changeSource(p, 'actionGroup', 'primary.treatment', { op: 'set', value: 'solid' })).toThrow();
  });
  it('enumerates only relevant inputs and respects first match', () => {
    const p = examples(), d = p.definitions.searchBar;
    const table = decisions(p, ctx, d, 'trailingMode');
    expect(table.rows.map(r => r.value).sort()).toEqual(['clear','empty','empty','empty','progress','progress','progress','progress']);
    expect(decisions(p, ctx, p.definitions.actionGroup, 'actionTreatment').rows.map(r => r.value))
      .toEqual(['transparent','transparent','subtle','solid']);
    d.facets.trailingMode.compute!.branches.reverse();
    expect(search(p, true).values.trailingMode).toBe('clear');
    d.facets.trailingMode.compute!.branches[0].if = { equals: ['trailingMode', true] };
    expect(codes(p)).toEqual(expect.arrayContaining(['operand', 'cycle']));
  });
  it('distinguishes absence, replacement, explicit empty, and disallowed types', () => {
    const p = examples();
    const lead = (leading: Item[]) => resolve(p, ctx, 'searchBar', { slots: { leading } });
    expect(search(p).roots[0].slots['leading-slot'][0].glyph).toBe('search');
    expect(lead([{ id: 'alt', component: 'icon', glyph: 'help' }]).roots[0].slots['leading-slot'].map(n => n.glyph)).toEqual(['help']);
    expect(lead([]).roots[0].slots['leading-slot']).toEqual([]);
    expect(lead([icon('md','subtle')]).issues[0].code).toBe('policy');
    p.definitions.searchBar.slots[0].min = 1;
    p.definitions.searchBar.slots[0].when = { equals: ['busy', true] };
    expect(lead([]).issues).toEqual([]);
  });
  it('checks the entire toolbar matrix, cardinality, allowed types, context and recursion', () => {
    const p = examples();
    const toolbar = (actions: Item[], layout = 'regular') => resolve(p, ctx, 'toolbar', { slots: { actions }, props: { layout } });
    for (const size of ['sm','md']) for (const treatment of ['transparent','subtle'])
      expect(toolbar([icon(size, treatment)]).issues.length).toBe((size === 'sm') === (treatment === 'transparent') ? 0 : 1);
    const rule = p.definitions.toolbar.slots[0].accept[0];
    expect(choices(rule, ctx, p, { size: 'md' })).toEqual([{ size: 'md', treatment: 'subtle' }]);
    expect(choices(rule, ctx, p, { treatment: 'transparent' })).toEqual([{ size: 'sm', treatment: 'transparent' }]);
    const items = [
      { id: 'action', component: 'button', label: 'Save', props: { size: 'sm', treatment: 'subtle', intent: 'action' } },
      { id: 'query', component: 'searchBar', props: { size: 'sm', appearance: 'subtle' } },
    ] as Item[];
    expect(toolbar(items).issues).toEqual([]);
    expect(toolbar(items, 'compact').issues.filter(i => i.code === 'policy')).toHaveLength(2);
    expect(toolbar([...items, ...items.map(i => ({ ...i, id: i.id + 'B' }))]).issues[0].code).toBe('count');
    p.definitions.toolbar.parts.push(part('loop', 'toolbar'));
    p.definitions.toolbar.slots[0].fallback = ['loop'];
    expect(codes(p)).toEqual(expect.arrayContaining(['recursive','type']));
  });
  it('isolates nested calls, blocks private writes on import, supports pinned base patches', () => {
    const p = examples();
    p.definitions.pair = definition('pair', 'Pair', [part('left','searchBar'),part('right','searchBar')]);
    p.overrides.pair = { 'left.size': 'lg' };
    const pair = resolve(p, ctx, 'pair');
    expect(pair.children.left.values['clearAction.size']).toBe('md');
    expect(pair.children.right.values['clearAction.size']).toBe('sm');
    p.overrides.pair['left.clearAction.treatment'] = 'solid';
    expect(() => imported(p)).toThrow(/private/);
    const base = examples();
    const derived: Product = { ...examples(), base: { id: 'brand', revision: '17' }, extends: { ...base, id: 'brand', revision: '17' }, defaults: {}, overrides: {}, definitions: {} };
    derived.overrides.searchBar = { 'clearAction.treatment': 'solid' };
    expect(() => imported(derived)).toThrow(/lock/);
    derived.overrides = {};
    derived.base.revision = '18';
    expect(() => imported(derived)).toThrow(/base/);
  });
  it('derives agent explanations from the same expressions and reloads without losing provenance', () => {
    const p = examples();
    const before = agent(p, ctx);
    p.definitions.searchBar.bindings['clearAction.size'].map![1].to = 'xs';
    p.overrides.searchBar['field.treatment'] = 'solid';
    p.definitions.toolbar.slots[0].accept.pop();
    const after = agent(p, ctx);
    expect(after.markdown).not.toBe(before.markdown);
    expect(after.markdown).toContain('md → xs');
    expect(after.components.searchBar.sample.values).toMatchObject({ 'clearAction.size': 'xs', 'field.treatment': 'solid' });
    const restored = imported(p);
    expect(restored).toEqual(p);
    expect(resolve(restored, after.context, 'searchBar', after.components.searchBar.call)).toEqual(after.components.searchBar.sample);
  });
  it('resolves renamed public names while existing callers retain stable IDs', () => {
    const p = examples();
    const d = p.definitions.searchBar;
    d.facets.size.name = 'scale';
    d.slots[0].name = 'prefix';
    const call = resolvePublic(p, ctx, d.id, { props: { scale: 'lg' }, slots: { prefix: [] } });
    expect(call.issues).toEqual([]);
    expect(call.values['clearAction.size']).toBe('md');
    expect(call.roots[0].slots['leading-slot']).toEqual([]);
    expect(resolvePublic(p, ctx, d.id, { props: { size: 'md', trailingMode: 'empty' } }).issues).toHaveLength(2);
    delete d.facets.appearance;
    expect(search(p).values['field.treatment']).toBe('subtle');
    expect(() => expose(d, 'color', 'field.treatment', ctx.catalog.input.axes.treatment,
      { name: 'color', choices: ['red'] })).toThrow();
    p.defaults.input.treatment = 'transparent';
    expose(d, 'surface', 'field.treatment', ctx.catalog.input.axes.treatment, { name: 'style', choices: ['solid', 'subtle'] });
    changeSource(p, d.id, 'field.treatment', { op: 'reset' });
    expect(codes(p)).toContain('domain');
    expect(() => agent(p, ctx)).toThrow(/domain/);
  });
  it('evaluates nested public slots and raw slot presence before selecting fallback', () => {
    const p = examples();
    const d = p.definitions.searchBar;
    d.parts[3].when = { all: [{ not: { equals: ['slot.leading',true] } }, { in: ['size',['sm','md']] }] };
    expect(resolve(p, ctx, d.id).active.progress).toBe(true);
    const outer = definition('wrapper','Wrapper',[part('body','searchBar'),part('alt','icon')]);
    outer.slots.push({ id: 'icon', owner: 'body', outlet: 'leading', min: 0, max: 1,
      content: ['alt'], fallback: [], accept: [{ component: 'icon', variants: 'all' }] });
    p.definitions.wrapper = outer;
    const tree = resolve(p, ctx, outer.id);
    expect(tree.issues).toEqual([]);
    expect(tree.children.body.active.progress).toBe(false);
    expect(tree.children.body.roots[0].slots['leading-slot'].map(x => x.id)).toEqual(['alt']);
    outer.slots[0].outlet = 'trailing';
    expect(codes(p)).toContain('outlet');
  });
  it('rejects invalid fallback, unreachable decisions, missing live variants and untyped input', () => {
    const p = examples();
    const d = p.definitions.toolbar;
    const rule = d.slots[0].accept[0];
    rule.variants = [];
    rule.named = ['tiny'];
    const local = { ...ctx, variants: { tiny: { name: 'Tiny', component: 'iconButton', axes: { size: ['sm'], treatment: ['transparent'] } } } };
    expect(codes(p)).toContain('variant');
    const call = { slots: { actions: [icon('sm','transparent')] } };
    expect(resolve(p, local, d.id, call).issues).toEqual([]);
    local.variants.tiny.axes.size = ['md'];
    expect(resolve(p, local, d.id, call).issues[0].code).toBe('policy');
    d.slots[0].fallback = ['bad'];
    d.parts.push(part('bad','iconButton','Add'));
    expect(resolve(p, local, d.id).issues).toEqual([]);
    p.overrides.toolbar = { 'bad.treatment': 'subtle' };
    expect(resolve(p, local, d.id).issues[0].code).toBe('policy');
    const search = p.definitions.searchBar;
    const rows = search.facets.trailingMode.compute!.branches;
    rows.push({ ...copy(rows[0]), id: 'duplicate' });
    expect(decisions(p, ctx, search, 'trailingMode').unreachable).toEqual(['duplicate']);
    expect(resolve(p, ctx, search.id, { slots: { leading: [{} as Item] } }).issues[0].code).toBe('content');
  });
  it('serializes one derived edit without copying unrelated inherited decisions', () => {
    const base = examples();
    const d = copy(base.definitions.searchBar);
    d.facets.size.name = 'scale';
    const p: Product = { schemaVersion: 1, base: { id: 'brand', revision: '17' },
      extends: { ...base, id: 'brand', revision: '17' }, definitions: { searchBar: d },
      defaults: {}, overrides: { searchBar: { 'field.treatment': 'solid' } } };
    const document = pack(p);
    expect(document.definitions).toEqual({});
    expect(Object.keys(document.changes.searchBar)).toEqual(['facets']);
    expect(unpack(document)).toEqual(p);
    changeSource(p, 'searchBar','field.treatment',{ op: 'reset' });
    expect(pack(p).overrides).toEqual({});
    expect(search(imported(p)).values.appearance).toBe('subtle');
  });
});

describe('Product JSON import limits', () => {
  it('checks the whole document before reading Product fields', () => {
    const prefix = '{"format":"alma.product","version":1,"items":[],"extra":';
    expect(() => readProduct(prefix + '['.repeat(128) + '0' + ']'.repeat(128) + '}')).toThrow('complexity limit');
    expect(() => readProduct(prefix + '1e999}')).toThrow('non-finite number');
    expect(() => readProduct(prefix + '{"constructor":false}}')).toThrow('unsafe object key');
    expect(() => readProduct(prefix + '{"id":"prototype"}}')).toThrow('unsafe token identifier');
  });

  it('preserves display names and opaque extension values', () => {
    const doc = { format: 'alma.product', version: 3, sheets: [{ id: 'demo', title: 'Demo', sections: [] }],
      $extensions: { 'org.example': { name: 'Prototype', note: 'custom' } } };
    expect(readProduct(JSON.stringify(doc)).$extensions).toEqual(doc.$extensions);
  });
});
