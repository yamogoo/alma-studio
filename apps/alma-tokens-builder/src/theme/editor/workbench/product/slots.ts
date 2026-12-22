import api from 'virtual:alma-component-api';
import { catalogEntries, intentLabel, type CatalogId } from '../catalog/entries';
import { entries, fieldInput, setSlot, slotList, type AxisValue, type Composition, type SlotComponent } from './brand';

export const fieldControls: CatalogId[] = ['input', 'button', 'textarea', 'switch', 'textInput'];

// Field has no visual props. Apply the sample's size to controls that support it
// and keep older Input settings from leaking into unrelated components.
export function fieldSlots(slots: Composition['slots'], variant: Record<string, AxisValue> = {}) {
  const child = slotList(slots?.default)[0] ?? fieldInput();
  const size = api[entries.get(child.component)!.name].props.find(prop => prop.name === 'size');
  const inherited = child.component === 'input' ? variant
    : size?.choices?.includes(String(variant.size)) ? { size: variant.size } : {};
  const { typography, iconSize } = variant;
  const props: SlotComponent['props'] = {
    ...inherited,
    ...(typography !== undefined ? { typography } : {}),
    ...(iconSize !== undefined ? { iconSize } : {}),
    ...child.props,
  };
  if (child.component === 'input' && props.treatment === 'opaque') {
    props.treatment = props.intent === 'plain' ? 'transparent' : 'solid';
  }
  return { default: { ...child, props } };
}

export function isInitialControl(node: Composition, key: string) {
  const child = slotList(node.slots?.[key])[0];
  return node.component === 'field' && key === 'default' && (!child ||
    child.component === 'input' && child.name === fieldInput().name && !child.slots && !Object.keys(child.props).length);
}

function managedByExample(owner: CatalogId, key: string) {
  return (owner === 'input' && key === 'control') ||
    (key === 'default' && (owner === 'nativeSelect' || owner === 'table'));
}

// A trigger forwards its events to one root and a Field controls one input.
export function allowsMultiple(owner: CatalogId, key: string) {
  if (managedByExample(owner, key) || key === 'trigger' || key === 'icon' || key === 'indicator') return false;
  return key !== 'default' || !['field', 'icon', 'iconButton', 'tooltip', 'contextMenu'].includes(owner);
}

export function canAppend(node: Composition, key: string) {
  return !node.slots?.[key] || isInitialControl(node, key) || allowsMultiple(node.component, key);
}

export function appendSlots(node: Composition, key: string, children: SlotComponent[]) {
  if (!children.length || !canAppend(node, key) || (children.length > 1 && !allowsMultiple(node.component, key))
    || !children.every(child => acceptsSlot(node.component, key, child.component))) {
    throw Error('This slot cannot accept another component.');
  }
  const current = isInitialControl(node, key) ? [] : slotList(node.slots?.[key]);
  const added = children.map((child, index) => current.length || index ? { ...child, id: crypto.randomUUID() } : child);
  return setSlot(node.slots, key, [...current, ...added]);
}

// Keep Button's original JSON keys. Other components use their public Vue slot names.
export const slotsByComponent = new Map(catalogEntries.map(({ id, name }) => {
  const slots = api[name].slots.filter(slot => !slot.deprecated).map(slot => {
    const key = id === 'button' ? slot.name.replace(/-slot$/, '') : slot.name;
    const label = intentLabel(key.replace(/-slot$/, '').replaceAll('-', ' '));
    return { key, label, description: slot.description, managed: managedByExample(id, key), multiple: allowsMultiple(id, key) };
  });
  slots.sort((a, b) => Number(a.key === 'default') - Number(b.key === 'default'));
  return [id, slots];
}));

// Structural slots have a specific DOM or parent/child contract. Trigger slots
// must expose a single focusable root for Ark's as-child event forwarding.
const triggers = new Set(['button', 'iconButton', 'link', 'toggle']);
const inline = new Set(['icon', 'badge', 'avatar', 'almaBrand', 'image', 'spinner', 'text', 'kbd', 'marker', 'logoThumbnail', 'metaInfo']);
export function acceptsSlot(owner: CatalogId, key: string, child: CatalogId): boolean {
  if (managedByExample(owner, key)) return false;
  if (key === 'trigger' || (key === 'default' && ['contextMenu', 'tooltip'].includes(owner))) return triggers.has(child);
  if (key === 'default') {
    if (owner === 'inputGroup') return child === 'input';
    if (owner === 'accordion') return child === 'accordionItem';
    if (owner === 'radioGroup') return child === 'radioButton';
    if (owner === 'buttonGroup') return child === 'button' || child === 'iconButton';
    if (owner === 'mainMenu') return child === 'mainMenuItem';
    if (owner === 'icon' || owner === 'iconButton') return child === 'icon';
  }
  if (owner === 'tabs' && key === 'tabs') return child === 'tab';
  if (owner === 'button') return true;
  if (key === 'icon' || key === 'indicator' || key.startsWith('option-') || key.startsWith('item-')
    || ['link', 'toggle', 'radioButton', 'tab', 'mainMenuItem', 'menuItem', 'interactiveCard', 'accordionTrigger'].includes(owner)) {
    return inline.has(child);
  }
  return true;
}
