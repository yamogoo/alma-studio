import { compositionRows, isPresentationAxis, updateComponent, variantAt,
  type AxisValue, type BrandItem, type Selection, type SlotComponent } from './brand';

type Values = Record<string, AxisValue>;
export type SlotScope = { axes: Selection } | { props: Values; when: Values };

// Ignore pinned interaction states and single choices shared by the entire set.
export function slotScope(axes: Selection, index?: number): SlotScope {
  const visible = Object.fromEntries(Object.entries(axes).filter(([key]) => isPresentationAxis(key)));
  if (index === undefined) return { axes: visible };
  const { props } = variantAt(visible, index);
  return { props, when: Object.fromEntries(Object.entries(props).filter(([key]) => visible[key].length > 1)) };
}

function matches(when: Values, props: Values) {
  return Object.entries(when).every(([key, value]) => props[key] === value);
}

function slotSize(slot: SlotComponent, props: Values) {
  const override = slot.sizeOverrides?.findLast(row => matches(row.when, props));
  return override ? override.size ?? undefined : slot.props.size;
}

export function selectedSizes(slot: SlotComponent, scope?: SlotScope) {
  if (!scope || !slot.sizeOverrides?.length) return [slot.props.size];
  if ('props' in scope) return [slotSize(slot, scope.props)];
  const sizes = sizeGroups(scope.axes, slot.sizeOverrides).map(axes => slotSize(slot, variantAt(axes, 0).props));
  return [...new Set(sizes)];
}

function withSize(slot: SlotComponent, size: AxisValue | undefined): SlotComponent {
  const { sizeOverrides, ...base } = slot;
  const props = { ...base.props };
  if (size === undefined) delete props.size;
  else props.size = size;
  return { ...base, props };
}

export function setSlotSize(slot: SlotComponent, scope: SlotScope | undefined, size: AxisValue | undefined): SlotComponent {
  if (!scope || 'axes' in scope || !Object.keys(scope.when).length) return withSize(slot, size);
  const { when, props } = scope;
  const sizeOverrides = (slot.sizeOverrides ?? []).filter(row => !matches(row.when, when) || !matches(when, row.when));
  if (slotSize({ ...slot, sizeOverrides }, props) !== size) sizeOverrides.push({ when, size: size ?? null });
  return sizeOverrides.length ? { ...slot, sizeOverrides } : withSize(slot, slot.props.size);
}

// Resolve only the requested sample. The stored tree remains shared by all variants.
export function resolveSlotSizes(item: BrandItem, props: Values): BrandItem {
  if (!item.slots && !item.parts) return item;
  let result = item;
  for (const { child, path } of compositionRows(item)) {
    if (!child?.sizeOverrides) continue;
    result = updateComponent(result, path, () => withSize(child, slotSize(child, props)));
  }
  return result;
}

// State matrices and the set inspector only need distinct slot configurations.
// Keep unrelated axes grouped even when a sheet has thousands of combinations.
export function slotSizeGroups(item: BrandItem): Selection[] {
  return sizeGroups(item.axes, compositionRows(item).flatMap(row => row.child?.sizeOverrides ?? []));
}

function sizeGroups(axes: Selection, rules: { when: Values }[]) {
  let groups = [axes];
  for (const { when } of rules) {
    const entries = Object.entries(when);
    groups = groups.flatMap(group => {
      if (!entries.every(([key, value]) => group[key]?.includes(value))) return [group];
      const matched = { ...group };
      const before: Selection[] = [], after: Selection[] = [];
      for (const [key, value] of entries) {
        const options = group[key];
        const index = options.indexOf(value);
        if (index > 0) before.push({ ...matched, [key]: options.slice(0, index) });
        if (index < options.length - 1) after.unshift({ ...matched, [key]: options.slice(index + 1) });
        matched[key] = [value];
      }
      return [...before, matched, ...after];
    });
  }
  return groups;
}
