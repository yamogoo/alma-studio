import { brandTitle, type BrandLogo } from '@alma-tokens/ds-vue/brands';
import type { ImageContent } from '../../imageAsset';
import { catalogEntries, catalogGroups, type CatalogId } from '../catalog/entries';

export type AxisValue = string | boolean | number;
export type Selection = Record<string, AxisValue[]>;
export { slotIcons } from './contracts/model';
export const cardParts = ['header', 'content', 'footer'] as const;
export type CardPart = typeof cardParts[number];
export const partLabel = (part: CardPart) => 'Card' + part[0].toUpperCase() + part.slice(1);
export type CardChild = SlotComponent & { id: string };
export type CardParts = Partial<Record<CardPart, CardChild[]>>;

// Keep the existing single-child representation in Product JSON. Siblings
// are ordered and each additional child has an ID local to its slot.
export type SlotValue = SlotComponent | SlotComponent[];
export interface Composition {
  image?: ImageContent;
  component: CatalogId;
  slots?: Record<string, SlotValue>;
  parts?: CardParts;
}
export interface SlotComponent extends Composition {
  /** Named insertion point backed by an Inline container's default slot. */
  outlet?: true;
  id?: string;
  name: string;
  props: Record<string, AxisValue>;
  // Match the parent axes by value so reordering the samples preserves their sizes.
  // A null size means Inherit even when the whole set has an explicit size.
  sizeOverrides?: { when: Record<string, AxisValue>; size: AxisValue | null }[];
}
export interface BrandItem extends Composition {
  definitionId?: string;
  id: string;
  name: string;
  annotation: string;
  axes: Selection;
}

export function slotList(value?: SlotValue): SlotComponent[] {
  return Array.isArray(value) ? value : value ? [value] : [];
}

export function setSlot(slots: Composition['slots'], key: string, children: SlotComponent[]) {
  const next = { ...slots };
  if (!children.length) delete next[key];
  else next[key] = children.length === 1 ? children[0] : children;
  return Object.keys(next).length ? next : undefined;
}

export function fieldInput(): SlotComponent {
  return { component: 'input', name: 'Workspace', props: {} };
}

// Earlier Field examples stored only the presentation axes of the implicit input.
export function slotsOf(node: Composition) {
  return node.component === 'field' && !node.slots?.default ? { default: fieldInput() } : node.slots;
}

// Older cards could assign one component to the default slot.
export function partsOf(card: Composition): CardParts {
  if (card.parts) return card.parts;
  const children = slotList(card.slots?.default);
  return children.length ? { content: children.map((child, index) =>
    ({ ...child, id: index ? 'legacy-content-' + index : 'legacy-content' })) } : {};
}

// A card can itself be a child of another card or an assignment in a named slot.
export type SlotStep = { slot: string; id?: string };
export type CardPath = ({ child: string } | SlotStep)[];
export function slotStep(slot: string, id?: string): SlotStep {
  return id ? { slot, id } : { slot };
}

function assignedChild(node: Composition, step: SlotStep) {
  return slotList(slotsOf(node)?.[step.slot]).find(child => child.id === step.id);
}
export function componentAt(root: Composition, path: CardPath): Composition | undefined {
  let node = root;
  for (const step of path) {
    const child = 'slot' in step ? assignedChild(node, step)
      : Object.values(partsOf(node)).flat().find(row => row.id === step.child);
    if (!child) return;
    node = child;
  }
  return node;
}

// Copy only the ancestors of the edit. A stale path must never edit its parent.
export function updateComponent<T extends Composition>(node: T, path: CardPath, update: (target: Composition) => Composition): T {
  const [step, ...rest] = path;
  if (!step) return update(node) as T;
  if ('slot' in step) {
    const children = slotList(slotsOf(node)?.[step.slot]);
    const slot = children.find(row => row.id === step.id);
    if (!slot) return node;
    const next = updateComponent(slot, rest, update);
    return next === slot ? node : { ...node,
      slots: setSlot(node.slots, step.slot, children.map(row => row === slot ? next : row)) };
  }
  if (node.component !== 'card') return node;
  const parts = partsOf(node);
  for (const key of cardParts) {
    const list = parts[key];
    const current = list?.find(entry => entry.id === step.child);
    if (!list || !current) continue;
    const next = updateComponent(current, rest, update);
    if (next === current) return node;
    return { ...node, slots: undefined, parts: { ...parts, [key]: list.map(row => row === current ? next : row) } };
  }
  return node;
}

export function appendCardChild<T extends Composition>(node: T, path: CardPath, part: CardPart, child: CardChild): T {
  return updateComponent(node, path, card => {
    if (card.component !== 'card') return card;
    const parts = partsOf(card);
    return { ...card, slots: undefined, parts: { ...parts, [part]: [...(parts[part] ?? []), child] } };
  });
}

export function removeChild(item: BrandItem, path: CardPath) {
  const last = path.at(-1);
  if (!last) return item;
  return updateComponent(item, path.slice(0, -1), parent => {
    if ('slot' in last) {
      const children = slotList(parent.slots?.[last.slot]);
      const rest = children.filter(child => child.id !== last.id);
      if (rest.length === children.length) return parent;
      return { ...parent, slots: setSlot(parent.slots, last.slot, rest) };
    }
    const parts = partsOf(parent);
    for (const key of cardParts) {
      const list = parts[key];
      if (list?.some(row => row.id === last.child)) {
        return { ...parent, slots: undefined, parts: { ...parts, [key]: list.filter(row => row.id !== last.child) } };
      }
    }
    return parent;
  });
}

type ButtonChild = { component: string; outlet?: boolean; slots?: Record<string, ButtonChild | ButtonChild[]> };
export function buttonNeedsContainer(slots: Record<string, ButtonChild | ButtonChild[]> | undefined): boolean {
  return Object.values(slots ?? {}).flat().some(child => child.outlet ? buttonNeedsContainer(child.slots)
    : !['icon', 'text', 'badge', 'avatar', 'almaBrand', 'image', 'spinner', 'kbd'].includes(child.component));
}

export interface Cell {
  column: number;
  row: number;
}
export interface BrandGroup {
  id: string;
  title: string;
  description: string;
  items: BrandItem[];
}
export interface BrandSection extends Cell {
  id: string;
  title: string;
  description: string;
  /** Canvas pixels before zoom. Omitted height follows the section's content. */
  width?: number;
  height?: number;
  groups: BrandGroup[];
}
export interface BrandSheet {
  id: string;
  title: string;
  sections: BrandSection[];
}
export interface Brand {
  $extensions?: Record<string, unknown>;
  product?: import("./contracts/model").Product;
  version: 3;
  kitRevision?: 1;
  sheets: BrandSheet[];
}
export type StoredBrand = Brand | { version: 2; sections: BrandSection[] } | { version: 1; items: (BrandItem & { x: number; y: number })[] };

export const entries = new Map(catalogEntries.map(entry => [entry.id, entry]));
// The product kit presents Field with its editable control. UI Kit keeps its
// original category so the catalog still routes to the Layout renderer.
export const productGroups = catalogGroups.map(({ group, entries: rows }) => ({
  group,
  entries: group === 'Forms' ? [entries.get('field')!, ...rows] : rows.filter(row => row.id !== 'field'),
}));
export const itemName = (item: BrandItem) => item.name.trim() || entries.get(item.component)!.label;
export const sizeLabel = (value: AxisValue) => typeof value === 'number' ? value + 'px' : String(value);

export function createItem(component: CatalogId, axes: Selection): BrandItem {
  return { id: crypto.randomUUID(), component, name: entries.get(component)!.label, annotation: '', axes };
}

// Preserve pinned values from older documents in storage and exports.
// On the editing canvas native controls own their interaction state.
const runtimeKeys = new Set(['state', 'active', 'selected', 'modelValue', 'disabled', 'readonly',
  'invalid', 'success', 'pending', 'paused', 'actionDisabled', 'secondaryActionDisabled']);
export const isPresentationAxis = (key: string) => !runtimeKeys.has(key);

function presentation<T>(values: Record<string, T>): Record<string, T> {
  if (Object.keys(values).every(isPresentationAxis)) return values;
  return Object.fromEntries(Object.entries(values).filter(([key]) => isPresentationAxis(key)));
}

function liveComposition(node: Composition): Pick<Composition, 'slots' | 'parts'> {
  const result: Pick<Composition, 'slots' | 'parts'> = {};
  if (node.slots) {
    const live = (child: SlotComponent) => ({ ...child, props: presentation(child.props), ...liveComposition(child) });
    result.slots = Object.fromEntries(Object.entries(node.slots).map(([side, value]) =>
      [side, Array.isArray(value) ? value.map(live) : live(value)]));
  }
  if (node.parts) {
    result.parts = {};
    for (const part of cardParts) {
      const children = node.parts[part];
      if (children) result.parts[part] = children.map(child =>
        ({ ...child, props: presentation(child.props), ...liveComposition(child) }));
    }
  }
  return result;
}

export function liveItem(item: BrandItem): BrandItem {
  const axes = presentation(item.axes);
  if (!item.slots && !item.parts && axes === item.axes) return item;
  return { ...item, axes, ...liveComposition(item) };
}

export function compositionRows(item: Composition) {
  const rows: { depth: number; label: string; child?: SlotComponent; path: CardPath }[] = [];
  function visit(node: Composition, depth: number, path: CardPath) {
    if (node.component === 'card') {
      const parts = partsOf(node);
      for (const part of cardParts) {
        const children = parts[part];
        if (!children) continue;
        rows.push({ depth, label: partLabel(part), path });
        for (const child of children) {
          const nested = [...path, { child: child.id }];
          rows.push({ depth: depth + 1, label: entries.get(child.component)!.label, child, path: nested });
          visit(child, depth + 2, nested);
        }
      }
      return;
    }
    for (const [key, value] of Object.entries(slotsOf(node) ?? {})) {
      const children = slotList(value);
      children.forEach((child, index) => {
        const label = key.replace(/-slot$/, '') + ' slot' + (children.length > 1 ? ' ' + (index + 1) : '');
        const nested = [...path, slotStep(key, child.id)];
        rows.push({ depth, label, child, path: nested });
        visit(child, depth + 1, nested);
      });
    }
  }
  visit(item, 0, []);
  return rows;
}

// Keep each named set compact even when it describes thousands of combinations.
export function variantCount(axes: Selection) {
  return Object.values(axes).reduce((count, values) => count * values.length, 1);
}

function presentationLabel(key: string, value: AxisValue) {
  if (key === 'iconSize') return 'Icon ' + sizeLabel(value);
  return key === 'size' ? sizeLabel(value) : String(value);
}

export function variantAt(axes: Selection, index: number) {
  const props: Record<string, AxisValue> = {};
  const caption: string[] = [];
  for (const [key, values] of Object.entries(axes)) {
    const value = values[index % values.length];
    index = Math.floor(index / values.length);
    props[key] = value;
    if (values.length > 1) {
      if (key === 'modelValue') caption.push(value ? 'On' : 'Off');
      else if (key === 'size' || key === 'iconSize') caption.push(presentationLabel(key, value));
      else caption.push(typeof value === 'boolean' ? (value ? key : 'No ' + key) : String(value));
    }
  }
  return { props, caption: caption.join(' · ') };
}

export function setValues(item: BrandItem, key: string, values: AxisValue[]): BrandItem {
  const axes = { ...item.axes };
  if (values.length) axes[key] = values;
  else delete axes[key];
  if (['button', 'iconButton'].includes(item.component) && axes.intent?.includes('debug')) {
    axes.prominence = ['high'];
  }
  if (key === 'invalid' && values.includes(true)) delete axes.success;
  if (key === 'success' && values.includes(true)) delete axes.invalid;
  return { ...item, axes };
}

export const sectionItems = (section: BrandSection) => section.groups.flatMap(group => group.items);
export const groupTitle = (group: BrandGroup) => group.title.trim() || 'Untitled group';
export const sectionTitle = (section: BrandSection) => section.title.trim() || 'Untitled section';
export const orderedSections = (sections: BrandSection[]) =>
  [...sections].sort((a, b) => a.row - b.row || a.column - b.column);

export function logoLabel(value: AxisValue) {
  const logo = String(value) as BrandLogo;
  const [, variant, appearance] = logo.split('_');
  return [brandTitle(logo), variant, appearance].join(' · ');
}

export function variantSummary(item: BrandItem) {
  const parts = Object.entries(item.axes).flatMap(([key, values]) => {
    if (values.length !== 1) return [];
    const value = values[0];
    if (key === 'logo') return [logoLabel(value)];
    if (key === 'modelValue') return [value ? 'Checked' : 'Unchecked'];
    if (typeof value === 'boolean') return value ? [key] : [];
    return [presentationLabel(key, value)];
  });
  return parts.join(' · ') || (variantCount(item.axes) === 1 ? 'Default variant' : '');
}

const markdownText = (text: string) => text.replace(/([\\`*_{}[\]()#+.!|~>-])/g, '\\$1')
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replace(/\r?\n/g, '  \n');

export function brandMarkdown(title: string, sheets: BrandSheet[]) {
  const lines = ['# ' + markdownText(title) + ' · Product DS', ''];
  for (const sheet of sheets) {
    lines.push('## ' + markdownText(sheet.title), '');
    for (const section of orderedSections(sheet.sections)) {
      lines.push('### ' + markdownText(sectionTitle(section)), '');
      if (section.description.trim()) lines.push(markdownText(section.description.trim()), '');
      for (const group of section.groups) {
        lines.push('#### ' + markdownText(groupTitle(group)), '');
        if (group.description.trim()) lines.push(markdownText(group.description.trim()), '');
        for (const item of group.items) {
          lines.push('##### ' + markdownText(itemName(item)), '');
          if (item.annotation.trim()) lines.push(markdownText(item.annotation.trim()), '');
          if (item.definitionId) { lines.push('- ProductDS · ' + markdownText(item.definitionId), ''); continue; }
          lines.push('- UI Kit · `' + entries.get(item.component)!.name + '`');
          for (const [key, values] of Object.entries(item.axes)) {
            lines.push('- `' + key + '` · ' + values.map(value => '`' + String(value) + '`').join(', '));
          }
          for (const { depth, label, child } of compositionRows(item)) {
            const indent = '  '.repeat(depth);
            const content = child ? ' · ' + markdownText(child.name) + ' · `' + entries.get(child.component)!.name + '`' : '';
            lines.push(indent + '- ' + label + content);
            for (const [key, value] of Object.entries(child?.props ?? {})) lines.push(indent + '  - `' + key + '` · `' + value + '`');
          }
          lines.push('');
        }
      }
    }
  }
  return lines.join('\n');
}

// Earlier projects stored a single Product board. Keep its IDs, coordinates,
// edits and annotations intact alongside the new kit. Explicit imports and
// subsequent edits (including an intentionally empty board) are authoritative.
export function projectSheets(saved: Brand | undefined, kit: Brand): BrandSheet[] {
  if (!saved) return kit.sheets;
  if (saved.kitRevision || !saved.sheets.some(sheet => sheet.id === 'sheet-main')) return saved.sheets;
  const ids = new Set(saved.sheets.map(sheet => sheet.id));
  const additions = kit.sheets.filter(sheet => !ids.has(sheet.id));
  if (!additions.length) return saved.sheets;
  return [additions[0], ...saved.sheets, ...additions.slice(1)];
}
