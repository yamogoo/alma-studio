import type { InjectionKey, ShallowRef } from 'vue';
import { componentAt, createItem, liveItem, slotIcons, slotList, updateComponent, variantAt, variantCount, type BrandItem, type CardPath, type Composition, type SlotComponent } from './brand';
import type { CanvasSelection } from '../catalog/canvasContract';
import { resolveSlotSizes } from './slotSize';
import { copy } from './contracts/model';
import { acceptsSlot, appendSlots, canAppend, fieldSlots, slotsByComponent } from './slots';

export type ClipboardCommand = 'copy' | 'cut' | 'paste';
export interface ComponentClip {
  item: BrandItem;
  variant: number;
}

export const componentClipboard: InjectionKey<Readonly<ShallowRef<ComponentClip | undefined>>> = Symbol('componentClipboard');

export function editingTextOrDialog(target: EventTarget | null) {
  if (!(target instanceof Element)) return true;
  if (target.closest('textarea, select, [contenteditable], [role="textbox"], [role="dialog"], dialog')) return true;
  return target instanceof HTMLInputElement && !['button', 'checkbox', 'radio', 'range', 'submit', 'reset', 'color'].includes(target.type);
}

export function clipboardCommand(event: KeyboardEvent): ClipboardCommand | undefined {
  if (event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey || !(event.ctrlKey || event.metaKey)) return;
  if (editingTextOrDialog(event.target)) return;
  // Physical keys keep the shortcuts available with a Cyrillic keyboard layout.
  const key = event.key.toLowerCase();
  const command = /^[a-z]$/.test(key) ? key : event.code.replace(/^Key/, '').toLowerCase();
  if (command === 'v') return 'paste';
  if (window.getSelection()?.isCollapsed === false) return;
  if (command === 'c') return 'copy';
  if (command === 'x') return 'cut';
}

export function selectedClip(item: BrandItem, { variant, path = [] }: CanvasSelection): ComponentClip {
  const axes = liveItem(item).axes;
  if (variant !== undefined && (variant < 0 || variant >= variantCount(axes))) throw Error('Select a visible variant.');
  const { props } = variantAt(axes, variant ?? 0);
  if (variant !== undefined || path.length) item = resolveSlotSizes(item, props);
  if (!path.length) {
    const source = copy(item);
    if (variant !== undefined) {
      // Keep hidden legacy axes intact when isolating a visible combination.
      for (const [key, value] of Object.entries(props)) source.axes[key] = [value];
    }
    return { item: source, variant: 0 };
  }
  const node = componentAt(item, path) as SlotComponent | undefined;
  if (!node) throw Error('Select a component on the canvas.');
  const parent = componentAt(item, path.slice(0, -1))!;
  const child = parent.component === 'field'
    ? fieldSlots(parent.slots, parent === item ? props : {}).default : node;
  return childClip(child);
}

export function childClip(child: SlotComponent): ComponentClip {
  const { component, props, name, image, slots, parts } = child;
  const source = createItem(component, Object.fromEntries(Object.entries(props).map(([key, value]) => [key, [value]])));
  return { item: copy({ ...source, name, image, slots, parts }), variant: 0 };
}

// Subtract one point from a Cartesian product without expanding every combination.
// Each remaining set differs from the removed point on its first unmatched axis.
export function withoutVariant(item: BrandItem, index: number): BrandItem[] {
  const axes = liveItem(item).axes;
  if (index < 0 || index >= variantCount(axes)) return [item];
  const result: BrandItem[] = [];
  const prefix = { ...item.axes };
  for (const [key, value] of Object.entries(variantAt(axes, index).props)) {
    const remaining = axes[key].filter(option => option !== value);
    if (remaining.length) result.push({ ...item, id: result.length ? crypto.randomUUID() : item.id,
      axes: { ...prefix, [key]: remaining } });
    prefix[key] = [value];
  }
  return result;
}

// Slots belong to the set. Give a directly edited example its own set only
// when its siblings need to keep their existing slot assignments.
export function replaceVariant(item: BrandItem, index: number, edited: BrandItem) {
  const rest = withoutVariant(item, index);
  if (!rest.length) return { item: edited, rows: [edited] };
  const isolated = pasteItem(selectedClip(edited, { variant: index }));
  return { item: isolated, rows: index ? [...rest, isolated] : [isolated, ...rest] };
}

export function pasteOptions(node: Composition, clip: ComponentClip) {
  if (clip.item.definitionId || ['card', 'image', 'almaBrand'].includes(node.component)) return [];
  return (slotsByComponent.get(node.component) ?? []).filter(({ key, managed }) =>
    !managed && canAppend(node, key) && acceptsSlot(node.component, key, clip.item.component));
}

export function pasteInSlot(item: BrandItem, path: CardPath, key: string, clip: ComponentClip) {
  const next = updateComponent(item, path, node => {
    if (!pasteOptions(node, clip).some(slot => slot.key === key)) return node;
    return { ...node, slots: appendSlots(node, key, [pasteSlot(clip)]) };
  });
  if (next === item) throw Error('Select a compatible slot.');
  return next;
}

export function pasteItem(clip: ComponentClip): BrandItem {
  return { ...copy(clip.item), id: crypto.randomUUID() };
}

// Child IDs are unique within a set, including cards nested inside named slots.
function renewChildren(node: Composition) {
  for (const list of Object.values(node.parts ?? {})) {
    for (const child of list) {
      child.id = crypto.randomUUID();
      renewChildren(child);
    }
  }
  for (const value of Object.values(node.slots ?? {})) slotList(value).forEach(renewChildren);
}

export function pasteSlot(clip: ComponentClip): SlotComponent {
  if (clip.item.definitionId) throw Error('Use a Product DS composition for this component.');
  const item = liveItem(copy(clip.item));
  const { props } = variantAt(item.axes, clip.variant);
  const { component, slots, parts, image } = resolveSlotSizes(item, props);
  const name = component === 'icon' && !slotIcons.some(icon => icon === item.name) ? 'check' : item.name;
  const result: SlotComponent = component === 'field'
    ? { component, name, props: {}, slots: fieldSlots(slots, props) }
    : { component, name, props, slots, parts, image };
  renewChildren(result);
  return result;
}
