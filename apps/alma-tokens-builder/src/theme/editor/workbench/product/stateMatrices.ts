import type { ProductScene } from '../catalog/canvasContract';
import { intentLabel, type CatalogId } from '../catalog/entries';
import type { Axis } from './axes';
import { entries, groupTitle, isPresentationAxis, itemName, liveItem, orderedSections, partsOf, sectionTitle, slotList,
  variantAt, variantCount, type AxisValue, type BrandItem, type Selection, type SlotComponent } from './brand';
import type { Node, Values } from './contracts/model';
import { fieldSlots } from './slots';
import { resolveSlotSizes, slotSizeGroups } from './slotSize';

interface Column { label: string; props: Values }
export type MatrixColumns = Partial<Record<CatalogId, Column[]>>;

// Use the same public props that the interactive editor omits from its axes.
// A column pins one state at a time. In particular, invalid and success never overlap.
export function matrixColumns(catalog: Map<CatalogId, Axis[]>, order: readonly string[]): MatrixColumns {
  const result: MatrixColumns = {};
  for (const [id, axes] of catalog) {
    const states = axes.find(axis => axis.key === 'state')?.choices ?? [];
    const flags = axes.filter(axis => !isPresentationAxis(axis.key) && axis.choices.includes(true));
    if (!states.length && !flags.length) continue;
    const base: Values = Object.fromEntries(flags.map(axis => [axis.key, false]));
    if (states.includes('default')) base.state = 'default';
    const columns: Column[] = [{ label: 'Default', props: base }];
    for (const value of states) if (value !== 'default') {
      columns.push({ label: intentLabel(String(value)), props: { ...base, state: value } });
    }
    for (const { key } of flags) {
      if (states.includes(key)) continue;
      const label = key === 'modelValue' ? (id === 'toggle' ? 'Pressed' : 'Checked') : key === 'readonly' ? 'Read only' : intentLabel(key);
      columns.push({ label, props: { ...base, [key]: true } });
    }
    const rank = (column: Column) => {
      const index = order.indexOf(column.label.toLowerCase());
      return column.label === 'Disabled' ? Infinity : index < 0 ? order.length : index;
    };
    if (columns.length > 1) result[id] = columns.sort((a, b) => rank(a) - rank(b));
  }
  return result;
}

interface Source {
  id: string;
  location: string;
  path: string;
  group: string;
}
interface Usage {
  axes: Selection;
  label: string;
  source: Source;
  slots?: BrandItem['slots'];
  image?: BrandItem['image'];
  node?: Node;
  icon?: SlotComponent;
}
export interface Matrix {
  key: string;
  component: CatalogId;
  name: string;
  intent?: AxisValue;
  columns: Column[];
  uses: Usage[];
  count: number;
}

const fixed = (props: Values): Selection => Object.fromEntries(Object.entries(props).map(([key, value]) => [key, [value]]));

export function matrixIndex(scene: ProductScene, theme: Record<string, Values>, sheetId = '') {
  const matrices = new Map<string, Matrix>();
  let preferred = '';
  function add(id: CatalogId, example: Usage, selectedIntent?: AxisValue) {
    const columns = scene.matrix?.columns[id];
    if (!columns) return;
    const name = entries.get(id)!.name;
    const axes = { ...fixed(theme[name] ?? {}), ...example.axes };
    selectedIntent ??= axes.intent?.[0];
    for (const intent of axes.intent ?? [undefined]) {
      const key = intent === undefined ? name : name + '.' + intent;
      const family: Matrix = matrices.get(key) ?? { key, name, component: id, intent, columns, uses: [], count: 0 };
      const values = intent === undefined ? axes : { ...axes, intent: [intent] };
      family.uses.push({ ...example, axes: values });
      family.count += variantCount(values);
      if (!preferred && example.source.id === scene.selected && intent === selectedIntent) preferred = key;
      matrices.set(key, family);
    }
  }

  function visit(node: BrandItem | SlotComponent, source: Source, axes: Selection) {
    const id = node.component;
    const label = 'axes' in node ? itemName(node) : node.name || entries.get(id)!.label;
    const icon = id === 'icon' && 'props' in node && !node.slots ? node : undefined;
    const intent = 'axes' in node && source.id === scene.selected ? variantAt(node.axes, scene.matrix?.variant ?? 0).props.intent : undefined;
    const defaults = scene.defaults?.[id];
    if (defaults && 'props' in node) {
      const { typography, iconSize } = defaults;
      axes = { ...(typography !== undefined ? { typography: [typography] } : {}),
        ...(iconSize !== undefined ? { iconSize: [iconSize] } : {}), ...axes };
    }
    add(id, { axes, label, source, slots: node.slots, image: node.image, icon }, intent);
    if (id === 'card') {
      for (const [part, children] of Object.entries(partsOf(node))) {
        for (const child of children) visit(child, { ...source, path: source.path + ' / ' + part + ' / ' + child.name }, fixed(child.props));
      }
      return;
    }
    if (id === 'field') {
      // Field delegates visual axes to its control, including implicit legacy inputs.
      const child = fieldSlots(node.slots).default;
      const inherited: Selection = {};
      for (const [key, values] of Object.entries(axes)) {
        const choices = values.filter(value => fieldSlots(node.slots, { [key]: value }).default.props[key] !== undefined);
        if (choices.length) inherited[key] = choices;
      }
      visit(child, { ...source, path: source.path + ' / ' + child.name }, { ...inherited, ...fixed(child.props) });
      return;
    }
    for (const [slot, value] of Object.entries(node.slots ?? {})) {
      const children = slotList(value);
      children.forEach((child, index) => {
        const location = children.length > 1 ? slot + ' ' + (index + 1) : slot;
        visit(child, { ...source, path: source.path + ' / ' + location + ' / ' + child.name }, fixed(child.props));
      });
    }
  }

  function resolved(node: Node, source: Source) {
    const id = node.component as CatalogId;
    const label = node.label || scene.definitions?.[id]?.name || entries.get(id)?.label || id;
    const nested = { ...source, path: source.path + ' / ' + label };
    if (entries.has(id)) add(id, { axes: fixed(node.props), label, source: nested, node });
    for (const children of Object.values(node.slots)) for (const child of children) resolved(child, nested);
  }

  for (const sheet of scene.sheets) {
    if (sheetId && sheet.id !== sheetId) continue;
    for (const section of orderedSections(sheet.sections)) for (const group of section.groups) for (const item of group.items) {
      const source = { id: item.id, location: sheet.title + ' / ' + sectionTitle(section), group: groupTitle(group),
        path: [sheet.title, sectionTitle(section), groupTitle(group), itemName(item)].join(' / ') };
      if (item.definitionId) {
        for (const node of scene.instances?.[item.id]?.roots ?? []) resolved(node, source);
      } else {
        const live = liveItem(item);
        for (const axes of slotSizeGroups(live)) {
          const sample = resolveSlotSizes(live, variantAt(axes, 0).props);
          visit(sample, source, { ...fixed(scene.defaults?.[item.component] ?? {}), ...axes });
        }
      }
    }
  }
  // Keep the selected set visible on the first page even in a large product.
  const selected = matrices.get(preferred);
  selected?.uses.sort((a, b) => Number(b.source.id === scene.selected) - Number(a.source.id === scene.selected));
  return { matrices: [...matrices.values()], preferred };
}

// A family may reference thousands of combinations. Materialize only the visible page.
export function matrixPage(family: Matrix, start: number, limit: number) {
  const rows: (Usage & { props: Values })[] = [];
  for (const use of family.uses) {
    const count = variantCount(use.axes);
    if (start >= count) { start -= count; continue; }
    for (let index = start; index < count; index++) {
      rows.push({ ...use, props: variantAt(use.axes, index).props });
      if (rows.length === limit) return rows;
    }
    start = 0;
  }
  return rows;
}
