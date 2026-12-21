import type { CanvasSelection } from '../catalog/canvasContract';
import { intentLabel } from '../catalog/entries';
import { axesByComponent } from './axes';
import {
  cardParts, componentAt, entries, liveItem, partsOf, setSlot, setValues, slotList, updateComponent, variantAt, variantCount,
  type AxisValue, type BrandItem, type CardPath, type Composition, type SlotComponent,
} from './brand';
import { selectedSizes, setSlotSize, slotScope } from './slotSize';

export type ComponentChange =
  | { kind: 'name'; value: string }
  | { kind: 'axis'; key: string; value?: AxisValue }
  | { kind: 'reorder'; offset: -1 | 1 };

export interface ComponentEditor {
  target: string;
  component: BrandItem['component'];
  label: string;
  text?: { value: string; label: string };
  axes: { key: string; label: string; choices: AxisValue[]; value?: AxisValue }[];
  resize?: { key: string; steps: AxisValue[]; index: number };
  siblings?: { index: number; count: number };
}

// A corner drag stays within the current typography role or size scale.
// Pixel and named icon sizes are separate scales.
function resizeScale(key: string, choices: AxisValue[], value: AxisValue) {
  const sizes = ['xs', 'sm', 'md', 'lg', 'xl'];
  const prefix = key === 'variant' ? String(value).split('-')[0] + '-' : '';
  const steps: AxisValue[] = typeof value === 'number'
    ? choices.filter((n): n is number => typeof n === 'number').sort((a, b) => a - b)
    : sizes.map(size => prefix + size).filter(size => choices.includes(size));
  const index = steps.indexOf(value);
  if (steps.length > 1 && index >= 0) return { key, steps, index };
}

// Only offer text editing for authored labels. A replacement default slot
// owns its own text, and a catalog demo can have other, fixed sample copy.
function textLabel(node: Composition, nested: boolean) {
  if (node.component === 'field') return 'Field label';
  if (node.component === 'input') return 'Placeholder';
  if (node.slots?.default) return;
  if (node.component === 'text') return 'Text';
  if (node.component === 'button' || node.component === 'badge' ||
    (nested && ['link', 'toggle', 'checkbox', 'labeledCheckbox', 'switch'].includes(node.component))) {
    return entries.get(node.component)!.label + ' label';
  }
}

function siblings(parent: Composition, step: CardPath[number]) {
  if ('slot' in step) {
    const list = slotList(parent.slots?.[step.slot]);
    return { list, index: list.findIndex(node => node.id === step.id) };
  }
  const parts = partsOf(parent);
  for (const part of cardParts) {
    const list = parts[part];
    const index = list?.findIndex(node => node.id === step.child) ?? -1;
    if (list && index >= 0) return { part, list, index };
  }
}

export function componentEditor(item: BrandItem, selection: CanvasSelection,
  defaults?: Record<string, Record<string, AxisValue>>): ComponentEditor | undefined {
  const { path = [], variant } = selection;
  if (item.definitionId || selection.group || selection.compositionPart || (variant === undefined && !path.length)) return;
  const axes = liveItem(item).axes;
  const count = variantCount(axes);
  if (variant === undefined ? count > 1 : !Number.isSafeInteger(variant) || variant < 0 || variant >= count) return;
  const child = path.length ? componentAt(item, path) as SlotComponent | undefined : undefined;
  if (path.length && !child) return;
  const node = child ?? item;
  const component = node.component;
  const label = textLabel(node, !!child);
  const sample = variantAt(axes, variant ?? 0).props;
  const values = child ? child.props : sample;
  const parent = child && componentAt(item, path.slice(0, -1));
  const related = parent && siblings(parent, path.at(-1)!);
  const available = axesByComponent.get(component)!;
  const keys = component === 'text' ? ['variant', 'color'] : ['size', 'intent', 'treatment', 'layout', 'fit', 'variant'];
  const controls = keys.flatMap(key => {
    const axis = available.find(axis => axis.key === key);
    if (!axis) return [];
    const value = child && key === 'size' ? selectedSizes(child, slotScope(axes, variant))[0] : values[key];
    return [{ key, label: component === 'text' && key === 'variant' ? 'Typography' : intentLabel(key),
      choices: axis.choices, value }];
  }).slice(0, 2);
  const size = controls.find(axis => axis.key === (component === 'text' ? 'variant' : 'size'));
  const inherited = parent?.component === 'field' && parent === item ? sample.size : undefined;
  const initial = size && (size.value ?? inherited ?? defaults?.[component]?.[size.key]
    ?? available.find(axis => axis.key === size.key)?.initial ?? (component === 'text' ? 'body-md' : 'md'));
  return {
    target: JSON.stringify([item.id, variant, path, component, selection.part]),
    component, label: entries.get(component)!.label,
    text: label ? { label, value: node.name } : undefined,
    siblings: related && related.index >= 0 && related.list.length > 1
      ? { index: related.index, count: related.list.length } : undefined,
    axes: controls,
    resize: size && initial !== undefined ? resizeScale(size.key, size.choices, initial) : undefined,
  };
}

function reorder(item: BrandItem, path: CardPath, offset: number) {
  const step = path.at(-1);
  if (!step || (offset !== -1 && offset !== 1)) return item;
  return updateComponent(item, path.slice(0, -1), parent => {
    const group = siblings(parent, step);
    if (!group || group.index < 0) return parent;
    const { list, index, part } = group;
    const to = index + offset;
    if (!list[to]) return parent;
    const next = [...list];
    [next[index], next[to]] = [next[to], next[index]];
    if ('slot' in step) return { ...parent, slots: setSlot(parent.slots, step.slot, next) };
    return part ? { ...parent, slots: undefined, parts: { ...partsOf(parent), [part]: next } } : parent;
  });
}

// Validate against the current selection in the host, never apply arbitrary
// props or a replacement tree supplied by the preview iframe.
export function changeComponent(item: BrandItem, selection: CanvasSelection, change: ComponentChange) {
  const editor = componentEditor(item, selection);
  if (!editor) return item;
  const path = selection.path ?? [];
  if (change.kind === 'reorder') return reorder(item, path, change.offset);
  if (change.kind === 'name') {
    if (!editor.text || typeof change.value !== 'string' || !change.value.trim() || change.value === editor.text.value) return item;
    return updateComponent(item, path, node => ({ ...node, name: change.value }));
  }
  const { key, value } = change;
  const axis = editor.axes.find(axis => axis.key === key);
  if (!axis || axis.value === value || (value !== undefined && !axis.choices.includes(value))) return item;
  if (!path.length) return setValues(item, key, value === undefined ? [] : [value]);
  return updateComponent(item, path, node => {
    const child = node as SlotComponent;
    if (key === 'size') return setSlotSize(child, slotScope(item.axes, selection.variant), value);
    const props = { ...child.props };
    if (value === undefined) delete props[key];
    else props[key] = value;
    if (props.intent === 'debug') props.prominence = 'high';
    return { ...child, props };
  });
}
