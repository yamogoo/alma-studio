import { compositions } from '@alma-tokens/tokens/compositions';
import type { CatalogId } from '../../catalog/entries';
import { cardParts, slotIcons, slotList, type CardPart, entries, fieldInput, liveItem, partsOf, variantAt, type BrandItem, type SlotComponent } from '../brand';
import { allowsMultiple, fieldControls, fieldSlots, slotsByComponent } from '../slots';
import { kitId, inheritApi } from './publication';
import { part } from './examples';
import { copy, definition, mergeLayer, type Context, type Definition, type Part, type Product, type Slot } from './model';
import { recursive, resolve } from './resolve';
import { childClip, type ComponentClip } from '../clipboard';
import { resolveSlotSizes } from '../slotSize';

function controlSlot(owner: string, control: Part, expose = false): Slot {
  const components = new Set([control.component, ...fieldControls]);
  return {
    ...(expose ? { id: 'default', name: 'default' } : { id: crypto.randomUUID() }),
    owner, outlet: 'default', min: 0, max: 1, content: [control.id], fallback: [],
    accept: [...components].map(component => ({ component, variants: 'all' })),
  };
}

export function appendPart(d: Definition, node: Part) {
  d.parts.push(node);
  if (node.component !== 'field') return;
  const input = fieldInput();
  const control = part(crypto.randomUUID(), input.component, input.name);
  control.name = entries.get(input.component)!.label;
  d.parts.push(control);
  d.slots.push(controlSlot(node.id, control));
}

// Promote the current specimen, preserving legacy slot assignments and Card anatomy.
// The source set remains editable and its other variants stay intact.
export function promote(p: Product, source: BrandItem) {
  const id = crypto.randomUUID();
  if (Object.hasOwn(compositions, source.component) && !Object.keys(source.slots ?? {}).length) {
    const d: Definition = copy(compositions[source.component as keyof typeof compositions]);
    d.id = id;
    const { props } = variantAt(source.axes, 0);
    for (const [key, facet] of Object.entries(d.facets)) if (typeof props[key] === 'boolean') facet.initial = props[key];
    p.definitions[id] = d;
    return d;
  }
  const d = definition(id, source.name + ' composition');
  appendSpecimen(p, d, 'root', source, 0);
  const parent = mergeLayer(p).definitions[kitId(source.component)];
  if (parent?.kitOwner === source.component) inheritApi(p, d, parent);
  else d.privateProps = ['root.state'];
  p.definitions[id] = d;
  return d;
}

function appendSpecimen(p: Product, d: Definition, root: string, source: BrandItem, index: number) {
  const own = p.overrides[d.id] ?? {};
  function visit(key: string, node: BrandItem | SlotComponent): Part {
    const child = part(key, node.component, node.component === 'icon' ? undefined : node.name);
    child.name = entries.get(node.component)!.label;
    if (node.component === 'icon' && slotIcons.some(icon => icon === node.name)) child.glyph = node.name;
    if (node.image) child.image = node.image;
    d.parts.push(child);
    const props = 'axes' in node ? variantAt(node.axes, index).props : node.props;
    if (node.component === 'field') {
      const slot = fieldSlots(node.slots, props).default;
      const control = visit(crypto.randomUUID(), slot.component === 'input' && !slot.name.trim()
        ? { ...slot, name: node.name } : slot);
      d.slots.push(controlSlot(key, control, key === 'root'));
      return child;
    }
    for (const [axis, value] of Object.entries(props)) own[key + '.' + axis] = value;
    const slots = node.component === 'card' ? partsOf(node) :
      Object.fromEntries(Object.entries(node.slots ?? {}).map(([name, value]) => [name, slotList(value)]));
    for (const [outlet, children] of Object.entries(slots)) {
      const content = (children as SlotComponent[]).map(value => {
        const pid = crypto.randomUUID();
        visit(pid, value);
        return pid;
      });
      const components = new Set((children as SlotComponent[]).map(c => c.component));
      d.slots.push({ id: crypto.randomUUID(), owner: key, outlet, min: 0, max: Math.max(1, content.length),
        content, fallback: [], accept: [...components].map(component => ({ component, variants: 'all' })) });
    }
    return child;
  }
  const item = liveItem(source);
  visit(root, resolveSlotSizes(item, variantAt(item.axes, index).props));
  if (Object.keys(own).length) p.overrides[d.id] = own;
}


// Only detach plain UI kit content. A definition's bindings, public slots and
// named events cannot be represented by a stand-alone UI kit specimen.
export function compositionClip(product: Product, ctx: Context, owner: string, id: string, cut: boolean) {
  const layer = mergeLayer(product);
  const d = layer.definitions[owner];
  const ids = new Set<string>();
  function visit(key: string): SlotComponent {
    const part = d.parts.find(p => p.id === key);
    if (!part || ids.has(key)) throw Error('Select a saved part of this composition.');
    ids.add(key);
    const component = part.component as CatalogId;
    const owns = (k: string) => k.startsWith(key + '.');
    if (!entries.has(component) || part.when || part.search || d.host?.input === key ||
      Object.values(d.events).some(e => e.part === key) ||
      Object.values(d.projections ?? {}).some(r => owns(r.target)) || Object.keys(d.bindings).some(owns) || Object.keys(d.variantOverrides ?? {}).some(owns) || Object.keys(d.locks).some(owns) ||
      Object.values(d.facets).some(f => f.target && owns(f.target))) {
      throw Error('This part depends on its composition. Select the whole composition in Layers.');
    }
    const child: SlotComponent = { component, name: part.label || part.name, props: {} };
    if (part.image) child.image = part.image;
    if (component === 'icon' && part.glyph && slotIcons.some(glyph => glyph === part.glyph)) child.name = part.glyph;
    else if (part.glyph && part.glyph !== 'check') throw Error('This glyph is only available in its composition.');
    for (const [address, value] of Object.entries(layer.overrides[owner] ?? {})) {
      if (!owns(address)) continue;
      const prop = address.slice(key.length + 1);
      if (typeof value === 'object' || !ctx.catalog[component]?.axes[prop]?.choices.includes(value) ||
        prop.startsWith('material')) throw Error('Keep this property in its composition.');
      child.props[prop] = value;
    }
    for (const slot of d.slots.filter(s => s.owner === key)) {
      if (slot.when || slot.name || slot.fallback.length || slot.accept.some(rule => rule.variants !== 'all' || rule.when || rule.named))
        throw Error('This part owns a configured slot. Select the whole composition in Layers.');
      const children = (slot.content ?? []).map(visit);
      const outlet = slot.outlet;
      if (component === 'card' && cardParts.some(k => k === outlet)) {
        (child.parts ??= {})[outlet as CardPart] = children.map(row => ({ ...row, id: crypto.randomUUID() }));
      } else if (slotsByComponent.get(component)?.some(s => s.key === outlet) &&
          (children.length <= 1 || allowsMultiple(component, outlet))) {
        if (children.length) (child.slots ??= {})[outlet] = children.length === 1 ? children[0]
          : children.map((row, i) => i ? { ...row, id: crypto.randomUUID() } : row);
      } else throw Error('This slot layout requires a composition.');
    }
    return child;
  }
  const source = visit(id);
  const clip = childClip(source);
  if (!cut) return { clip };
  const next = copy(product);
  const def = next.definitions[owner] ??= copy(d);
  def.parts = def.parts.filter(part => !ids.has(part.id));
  if (!def.parts.length) throw Error('Select the whole composition in Layers to cut its last part.');
  def.slots = def.slots.filter(slot => !ids.has(slot.owner));
  for (const slot of def.slots) {
    if (slot.content) slot.content = slot.content.filter(key => !ids.has(key));
    slot.fallback = slot.fallback.filter(key => !ids.has(key));
  }
  for (const address of Object.keys(next.overrides[owner] ?? {})) {
    if (ids.has(address.split('.')[0])) delete next.overrides[owner][address];
  }
  const error = resolve(next, ctx, owner).issues.find(issue => !issue.warning);
  if (error) throw Error(error.reason);
  return { clip, product: next };
}

export interface SlotDestination {
  id: string;
  target: 'content' | 'fallback' | 'preview';
}

export function pasteIntoComposition(product: Product, ctx: Context, owner: string, clip: ComponentClip, destination?: SlotDestination) {
  const layer = mergeLayer(product);
  const component = clip.item.definitionId ?? clip.item.component;
  if (recursive(layer, owner, component)) throw Error('A composition cannot contain itself.');
  const next = copy(product);
  const d = next.definitions[owner] ??= copy(layer.definitions[owner]);
  const id = crypto.randomUUID();
  if (destination) {
    const slot = d.slots.find(s => s.id === destination.id);
    if (!slot || !slot.accept.some(rule => rule.component === component)) throw Error('This slot does not accept that component.');
    if (destination.target === 'preview') throw Error('Choose Content or Fallback to paste a saved component.');
    const list = slot[destination.target] ??= [];
    if (list.length >= slot.max) throw Error('This slot is full. Remove an item or select another slot.');
    list.push(id);
  }
  if (clip.item.definitionId) {
    const nested = layer.definitions[component];
    if (!nested) throw Error('This composition is no longer available.');
    d.parts.push({ ...part(id, component), name: nested.name });
  } else {
    appendSpecimen(next, d, id, copy(clip.item), clip.variant);
  }
  // Keep unfinished edits intact, but never commit a new contract violation.
  const errors = resolve(next, ctx, owner).issues.filter(issue => !issue.warning);
  if (errors.length) {
    const previous = resolve(product, ctx, owner).issues.filter(issue => !issue.warning);
    const added = errors.find(issue => !previous.some(old => old.address === issue.address && old.reason === issue.reason));
    if (added) throw Error(added.reason);
  }
  return { product: next, id };
}
