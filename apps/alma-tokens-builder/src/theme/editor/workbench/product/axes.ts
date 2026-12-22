import {validateMaterials, type MaterialConfig} from '@alma-tokens/tokens/materials';
import { parseTokenJson } from '../../importSafety';
import { isImageContent } from '../../imageAsset';
import { createCatalog, variants, themePatch, withMaterials } from './contracts/catalog';
import { validate, diagnostic, unpack } from './contracts/document';
import { get, mergeLayer, type Context } from './contracts/model';
import { SCENE_STATES } from '../sceneResolution';
import { matrixColumns } from './stateMatrices';
import { buttonPreview } from '../catalog/previewDefaults';
import { createTypographyConfig, generateTypography } from '@alma-tokens/typography';
import { getAlmaFoundationProfile } from '@alma-tokens/foundations';
import { presets as layoutPresets, spacing } from '@alma-tokens/tokens/layout';
import { iconSizes } from './contentSizing';
import { brandLogoIds } from '@alma-tokens/ds-vue/brands';
import { defaultTheme } from '@alma-tokens/ds-vue/theme';
import api from 'virtual:alma-component-api';
import type { CatalogId } from '../catalog/entries';
import { descriptions } from '../../documentation/componentDocumentation';
import { guidance } from './guidance';
import { recipes, typography, type Example } from './kit';
import { nextCell, validSectionSize } from './grid';
import { acceptsSlot, allowsMultiple, slotsByComponent } from './slots';
import { cardParts, type Composition, type CardChild, type CardPart, fieldInput, isPresentationAxis, slotIcons, slotList, productGroups, createItem, entries, type BrandSheet, type SlotComponent, type AxisValue, type Brand, type BrandSection, type BrandItem, type BrandGroup, type StoredBrand, type Cell, type Selection } from './brand';

export interface Axis {
  key: string;
  choices: AxisValue[];
  initial?: AxisValue;
}

// Only presentation props are editable. Routing, events, form submission and
// overlay bindings continue to be owned by the interactive catalog examples.
const flags = new Set([
  'reverse', 'wrap', 'native', 'busy', 'showProviders', 'showRegistration', 'loading', 'disabled', 'readonly', 'invalid', 'success', 'warning', 'required', 'selected', 'active', 'compact',
  'closable', 'divider', 'striped', 'block', 'lineNumbers', 'inline', 'copyable', 'filterable',
  'searchable', 'showAlpha', 'mask', 'destructive', 'pending', 'showPasswordHint', 'paused',
  'listOnly', 'showLabel', 'isLabelShown', 'expandable', 'withHandle', 'hideScrollbar', 'paddingInline',
  'spacingInline', 'isSystemMode', 'actionDisabled', 'secondaryActionDisabled', 'overlay', 'trigger', 'animateContent',
]);

// Explicit props in the sample override the library's fallback.
const sampleDefaults: Partial<Record<CatalogId, Record<string, AxisValue>>> = {
  inputGroup: defaultTheme.components.Input, inputOTP: defaultTheme.components.Input,
  button: buttonPreview, iconButton: buttonPreview, splitButton: buttonPreview,
  almaBrand: { logo: 'google_mark_default' },
  badge: { intent: 'success' }, alert: { intent: 'success' }, actionMessage: { intent: 'success' },
  palettePreview: { layout: 'grid' }, paletteSwatch: { size: 'grid' }, swatch: { size: 'lg' },
  code: { lineNumbers: false }, codeBlock: { lineNumbers: false }, pagination: { variant: 'numbered' },
  popover: { size: 'sm' }, layout: { layoutMode: 'grid' }, direction: { dir: 'rtl' },
  select: { searchable: true }, label: { required: true }, dataTable: { filterable: true },
  inset: { horizontal: 'lg', vertical: 'md' },
  sidebar: { divider: true }, listItem: { divider: true }, alertDialog: { destructive: true },
  paletteStripItem: { selected: true }, pageTransition: { direction: 'forward' },
};

// Keep the import domain independent of the active theme. A project can
// switch typography models and later return to its original choices.
const typeStyles = (['advanced-ds', 'apple-hig'] as const).flatMap(model =>
  generateTypography(createTypographyConfig('alma', { model })).map(row => row.id));

export function sizingAxes(id: CatalogId, specimen = false): Axis[] {
  if (['icon', 'image', 'almaBrand', 'inputStepper', 'separator', 'skeleton', 'spinner'].includes(id)) return [];
  const axes: Axis[] = [];
  if (id !== 'iconButton' && (id !== 'text' || specimen)) axes.push({ key: 'typography', choices: typeStyles });
  if (id !== 'text' && !(specimen && ['card', 'tooltip'].includes(id))) axes.push({ key: 'iconSize', choices: iconSizes });
  return axes;
}

const { modules } = getAlmaFoundationProfile('desktop');
function layoutSteps(family: 'spacing' | 'sizing') {
  return modules[family].map(path => family + '/' + path.split('/').at(-1));
}

function componentAxes(id: CatalogId): Axis[] {
  const { name } = entries.get(id)!;
  const defaults: Record<string, AxisValue> = {
    ...(Object.hasOwn(defaultTheme.components, name) ? defaultTheme.components[name as keyof typeof defaultTheme.components] : {}),
    ...sampleDefaults[id],
  };
  const props = [...api[name].props];
  if (id === 'textInput' || id === 'passwordInput') {
    props.push(...api.Input.props.filter(prop => ['intent', 'treatment', 'prominence', 'invalid', 'success', 'disabled', 'readonly'].includes(prop.name)));
  }
  const axes: Axis[] = [];
  for (const prop of props) {
    const key = prop.name;
    if (key === 'modelValue' && prop.type === 'boolean' && ['checkbox', 'labeledCheckbox', 'switch', 'toggle'].includes(id)) {
      axes.push({ key, choices: [false, true], initial: false });
      continue;
    }
    if (prop.deprecated || ['as', 'modelValue', 'role', 'activationMode', 'driver', 'overscrollBehavior'].includes(key)) continue;
    if (key === 'type' && ['button', 'iconButton'].includes(id)) continue;
    if (key === 'disabled' && props.some(prop => prop.name === 'state' && prop.choices?.includes('disabled'))) continue;
    const choices: AxisValue[] = id === 'almaBrand' && key === 'logo' ? [...brandLogoIds] : prop.choices ? [...prop.choices] : [];
    if (flags.has(key) && prop.type === 'boolean') choices.push(false, true);
    const iconSize = (id === 'icon' || id === 'almaBrand') && key === 'size';
    if (iconSize) choices.push(...iconSizes);
    if (['container','inline','stack'].includes(id)) {
      if (key === 'preset') choices.push(...Object.keys(layoutPresets));
      if (/^(inset|gap$|rowGap$|columnGap$)/.test(key))
        choices.push('default', 'inherit', ...Object.keys(spacing), 'zero', ...layoutSteps('spacing'));
      if (/^(min|max)?(inline|block)Size$/i.test(key)) choices.push('fill','content','auto','auth', ...layoutSteps('sizing'));
    }
    if (!choices.length) continue;
    if (key === 'size' && !iconSize) {
      const order = ['xs', 'sm', 'md', 'lg', 'xl'];
      choices.sort((a, b) => order.indexOf(String(a)) - order.indexOf(String(b)));
    }
    if (key === 'state') {
      const rank = (value: AxisValue) => {
        const index = SCENE_STATES.findIndex(state => state === value);
        return index < 0 ? SCENE_STATES.length : index;
      };
      choices.sort((a, b) => rank(a) - rank(b));
    }
    const value = defaults[key] ?? choices.find(choice => JSON.stringify(choice) === prop.default);
    const initial = choices.includes(value) ? value : undefined;
    axes.push({ key, choices: [...new Set(choices)], initial });
  }
  if (!['field', 'container', 'inline', 'stack'].includes(id)) axes.push(...sizingAxes(id));
  const priority = ['size', 'typography', 'iconSize', 'intent', 'treatment', 'prominence', 'radiusStrategy',
    'insetInlineStart', 'insetInlineEnd', 'state'];
  const rank = (axis: Axis) => priority.includes(axis.key) ? priority.indexOf(axis.key) : priority.length;
  return axes.sort((a, b) => rank(a) - rank(b));
}

const importAxes = new Map([...entries.keys()].map(id => [id, componentAxes(id)]));
export const axesByComponent = new Map([...importAxes].map(([id, axes]) =>
  [id, axes.filter(axis => isPresentationAxis(axis.key))]));
export const stateColumns = matrixColumns(importAxes, SCENE_STATES);
// Components may bind runtime flags. Ordinary specimens still use presentation axes only.
export const productCatalog = createCatalog(importAxes);
// Keep older sets with Input axes on the Field readable.
importAxes.set('field', importAxes.get('input')!);

export function initialAxes(id: CatalogId): Selection {
  return Object.fromEntries(axesByComponent.get(id)!.flatMap(axis =>
    axis.initial === undefined ? [] : [[axis.key, [axis.initial]]]));
}

export function newGroup(item: BrandItem, title = item.name): BrandGroup {
  return { id: 'group-' + item.id, title, description: '', items: [item] };
}

export function newSection(item: BrandItem, cell: Cell): BrandSection {
  const entry = entries.get(item.component)!;
  return {
    ...cell, id: 'section-' + item.id, title: entry.label, description: descriptions[entry.name],
    groups: [newGroup(item, item.name === entry.label ? 'Default' : item.name)],
  };
}

export function newComponent(component: CatalogId): BrandItem {
  // Input inherits each unselected value from this product. Explicit older sets keep their axes.
  const item = createItem(component, component === 'input' ? {} : initialAxes(component));
  if (component === 'field') {
    item.name = 'Collection name';
    item.slots = { default: fieldInput() };
  }
  item.annotation = guidance[entries.get(component)!.name];
  return item;
}

export function newSlot(component: CatalogId, compact = true): SlotComponent {
  if (component === 'field') return { component, name: 'Field', props: {}, slots: { default: fieldInput() } };
  if (component === 'icon') return { component, name: 'check', props: {} };
  if (component === 'text') return { component, name: 'Text', props: {} };
  const props = Object.fromEntries(Object.entries(initialAxes(component)).map(([key, values]) => [key, values[0]]));
  if (compact && axesByComponent.get(component)?.find(axis => axis.key === 'size')?.choices.includes('sm')) props.size = 'sm';
  return { component, name: component === 'almaBrand' ? 'Google' : entries.get(component)!.label, props };
}

export function newFieldControl(component: CatalogId) {
  if (component === 'input') return fieldInput();
  const control = newSlot(component, false);
  // The size of each sample comes from the set until the child overrides it.
  delete control.props.size;
  return control;
}

export function newCardChild(component: CatalogId, part: CardPart): CardChild {
  const child = newSlot(component, false);
  if (component === 'text') child.props.variant = part === 'header' ? 'title-sm' : 'body-md';
  return { ...child, id: crypto.randomUUID() };
}

function sample(component: CatalogId, recipe: Example): BrandItem {
  const item = newComponent(component);
  item.axes = { ...item.axes, ...recipe.axes };
  if (recipe.name) item.name = recipe.name;
  if (recipe.annotation) item.annotation = recipe.annotation;
  if (recipe.slots) item.slots = recipe.slots;
  return item;
}

function starterSection(component: CatalogId, index: number, examples = recipes[component]): BrandSection {
  const groups = examples.map(recipe => newGroup(sample(component, recipe), recipe.title));
  const section = newSection(groups[0].items[0], { column: index % 2, row: Math.floor(index / 2) });
  section.groups = groups;
  return section;
}

function foundationsSheet(): BrandSheet {
  const variants = axesByComponent.get('text')!.find(axis => axis.key === 'variant')!.choices;
  const order = ['sm', 'md', 'lg'];
  const type = starterSection('text', 0, typography.map(([title, name, annotation]) => ({
    title, name, annotation,
    axes: { variant: variants.filter(value => String(value).startsWith(title.toLowerCase() + '-'))
      .sort((a, b) => order.indexOf(String(a).slice(-2)) - order.indexOf(String(b).slice(-2))) },
  })));
  type.title = 'Typography';
  type.description = 'Use the project type scale to distinguish page titles, headings, labels and reading text.';
  const palette = starterSection('palettePreview', 1, [{ title: 'Color scales', axes: { layout: ['compact'] } }]);
  palette.title = 'Palette';
  palette.description = 'Select a swatch to inspect its name and value in the current project.';
  return { id: 'sheet-foundations', title: 'Foundations', sections: [type, palette] };
}

// Patterns use ordinary editable groups so each step can be annotated, moved or replaced.
function patternsSheet(): BrandSheet {
  function step(component: CatalogId, name: string, annotation: string, axes: Selection = {}) {
    return sample(component, { title: name, axes, name, annotation });
  }
  function group(title: string, ...items: BrandItem[]): BrandGroup {
    return { ...newGroup(items[0], title), items };
  }
  function pattern(column: number, row: number, title: string, description: string, ...groups: BrandGroup[]): BrandSection {
    return { id: 'section-' + groups[0].id, column, row, title, description, groups };
  }
  const sections = [
    pattern(0, 0, 'Create a collection', 'Collect the minimum information needed to start a collection.',
      group('Details', step('field', 'Collection name', 'Use a name that teammates can recognize in search.'),
        step('textarea', 'Description', 'Let the author explain the scope of the collection.')),
      group('Submit', step('button', 'Create collection', 'Create the collection once the name is available.'),
        step('alert', 'Confirmation', 'Confirm that the changes were saved.', { intent: ['success'] }))),
    pattern(1, 0, 'Export tokens', 'Keep the file format and reference policy visible before download.',
      group('Options', step('select', 'File format', 'Offer CSS, JSON and SCSS for the current platform.', { searchable: [false] }),
        step('labeledCheckbox', 'Include references', 'Preserve references when the receiving tool supports aliases.')),
      group('Download', step('splitButton', 'Export', 'Use the main action for the selected format.'),
        step('progressBar', 'Download progress', 'Show measurable progress once the file size is known.'))),
    pattern(0, 1, 'Browse records', 'Keep search, visible records and page controls in reading order.',
      group('Find a collection', step('searchInput', 'Search', 'Keep the query visible while browsing matches.'),
        step('dataTable', 'Collections', 'Present the name and status of each record.', { filterable: [false] }),
        step('pagination', 'Page', 'Return to the first page after a filter changes.')),
      group('No results', step('emptyStateBlock', 'Empty collection', 'Offer the first creation action when the list is empty.'))),
    pattern(1, 1, 'Archive a collection', 'Describe the impact before asking for confirmation.',
      group('Review', step('notice', 'Shared changes', 'Explain who else is affected before continuing.', { intent: ['neutral'] }),
        step('alertDialog', 'Confirm archive', 'Allow dismissal without changing the collection.', { destructive: [true] })),
      group('Recovery', step('alert', 'Failed request', 'Keep the collection visible if the request fails and offer a retry.', { intent: ['danger'] }))),
  ];
  return { id: 'sheet-patterns', title: 'Patterns', sections };
}

export function starterBrand(): Brand {
  const sheets: BrandSheet[] = productGroups.map(({ group, entries }) => ({
    id: 'sheet-' + group.toLowerCase().replaceAll(' ', '-'), title: group,
    sections: entries.map((entry, index) => starterSection(entry.id, index)),
  }));
  const [forms] = sheets.splice(sheets.findIndex(sheet => sheet.title === 'Forms'), 1);
  sheets.splice(1, 0, foundationsSheet(), forms, patternsSheet());
  return { version: 3, kitRevision: 1, sheets };
}

export function upgradeBrand(brand: StoredBrand): Brand {
  if (brand.version === 3) return brand;
  if (brand.version === 2) return { version: 3, sheets: [{ id: 'sheet-main', title: 'Product', sections: brand.sections }] };
  const sheets = new Map<string, BrandSheet>();
  for (const { x, y, ...item } of [...brand.items].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const title = item.component === 'field' ? 'Forms' : entries.get(item.component)!.group;
    let sheet = sheets.get(title);
    if (!sheet) {
      sheet = { id: 'sheet-' + title.toLowerCase().replaceAll(' ', '-'), title, sections: [] };
      sheets.set(title, sheet);
    }
    const section = sheet.sections.find(row => row.groups[0].items[0].component === item.component);
    if (section) section.groups.push(newGroup(item));
    else sheet.sections.push(newSection(item, nextCell(sheet.sections)));
  }
  if (!sheets.size) return upgradeBrand({ version: 2, sections: [] });
  return { version: 3, sheets: [...sheets.values()] };
}

// Translate the old Input treatment only on controls that used that axis.
function treatmentValue(id: string, key: string, value: AxisValue, plain: boolean) {
  if (key !== 'treatment' || value !== 'opaque') return value;
  if (id === 'nativeSelect' || id === 'textarea') return 'transparent';
  if (['input', 'field', 'textInput', 'passwordInput'].includes(id)) return plain ? 'transparent' : 'solid';
  return value;
}

export function readCompositionTree(row: Composition): Composition {
  const axes = importAxes.get(row.component);
  // Child IDs belong to one set. A duplicated set can retain its internal keys.
  const children = new Set<string>();
  function readChild(child: SlotComponent): SlotComponent {
    if (!child || typeof child.name !== 'string' || !entries.has(child.component)
      || !child.props || typeof child.props !== 'object' || Array.isArray(child.props)) throw new Error('Invalid slot component.');
    if (child.component === 'icon' && !slotIcons.some(icon => icon === child.name)) throw new Error('Unknown slot icon.');
    const props: SlotComponent['props'] = {};
    for (const [key, value] of Object.entries(child.props)) {
      const axis = importAxes.get(child.component)?.find(axis => axis.key === key);
      const normalized = treatmentValue(child.component, key, value, child.props.intent === 'plain');
      if (!axis?.choices.includes(normalized)) throw new Error('Invalid slot property ' + key + '.');
      props[key] = normalized;
    }
    if (props.intent === 'debug' && props.prominence !== 'high') throw new Error('Debug requires high prominence.');
    const slot: SlotComponent = { component: child.component, name: child.name, props };
    if (child.component === 'inline' && child.outlet === true) slot.outlet = true;
    if (child.sizeOverrides !== undefined) {
      const sizes = importAxes.get(child.component)?.find(axis => axis.key === 'size')?.choices;
      if (!sizes || !Array.isArray(child.sizeOverrides)) throw new Error('Invalid slot size overrides.');
      slot.sizeOverrides = child.sizeOverrides.map(rule => {
        if (!rule?.when || typeof rule.when !== 'object' || Array.isArray(rule.when) || !Object.keys(rule.when).length
          || !Object.entries(rule.when).every(([key, value]) => isPresentationAxis(key)
            && axes?.some(axis => axis.key === key && axis.choices.includes(value)))
          || (rule.size !== null && !sizes.includes(rule.size))) throw new Error('Invalid slot size override.');
        return { when: rule.when, size: rule.size };
      });
    }
    readComposition(child, slot);
    return slot;
  }
  function readComposition(source: Composition, target: Composition) {
    if (source.image !== undefined) {
      if (source.component !== 'image' || !isImageContent(source.image)) throw new Error('Invalid embedded image.');
      target.image = { src: source.image.src, alt: source.image.alt };
    }
    if (source.parts !== undefined) {
      if (source.component !== 'card' || source.slots !== undefined || !source.parts || typeof source.parts !== 'object'
        || Array.isArray(source.parts) || Object.keys(source.parts).some(key => !cardParts.includes(key as CardPart))) {
        throw new Error('Invalid card structure.');
      }
      target.parts = {};
      for (const part of cardParts) {
        const list = source.parts[part];
        if (list === undefined) continue;
        if (!Array.isArray(list)) throw new Error('Invalid card part.');
        target.parts[part] = list.map((child: CardChild) => {
          if (!child || typeof child.id !== 'string' || !/^[a-z0-9-]+$/i.test(child.id) || children.has(child.id)) {
            throw new Error('Invalid card child ID.');
          }
          children.add(child.id);
          return { ...readChild(child), id: child.id };
        });
      }
    }
    if (source.slots === undefined) return;
    const allowed = slotsByComponent.get(source.component)!;
    if (!source.slots || typeof source.slots !== 'object' || Array.isArray(source.slots)
      || Object.keys(source.slots).some(key => !allowed.some(slot => slot.key === key))) throw new Error('Invalid ' + source.component + ' slots.');
    target.slots = {};
    for (const [side, value] of Object.entries(source.slots)) {
      const list = slotList(value);
      if (!list.length || (list.length > 1 && !allowsMultiple(source.component, side))) {
        throw new Error('Invalid component count in ' + source.component + '.' + side + '.');
      }
      const keys = new Set<string>();
      const rows = list.map(child => {
        if (!child || !acceptsSlot(source.component, side, child.component)) throw new Error('Invalid slot component.');
        const row = readChild(child);
        // Older single assignments have no ID. Keep their implicit address
        // when they share the slot with newly added siblings.
        const id = child.id === undefined && keys.has('') ? crypto.randomUUID() : child.id;
        if (id !== undefined) {
          if (typeof id !== 'string' || !/^[a-z0-9-]+$/i.test(id)) throw new Error('Invalid slot child ID.');
          row.id = id;
        }
        if (keys.has(id ?? '')) throw new Error('Duplicate slot child ID.');
        keys.add(id ?? '');
        return row;
      });
      target.slots[side] = Array.isArray(value) ? rows : rows[0];
    }
  }
  const result: Composition = { component: row.component };
  readComposition(row, result);
  return result;
}

// Import only known visual values. Never forward arbitrary JSON as Vue props.
export function readProduct(raw: string, dimensions?: Context['dimensions']): Brand & { surfaceMaterials?: MaterialConfig } {
  const parsed = parseTokenJson(raw, 'product') as {
    format: string;
    version: number;
    items?: Extract<StoredBrand, { version: 1 }>['items'];
    sections?: BrandSection[];
    sheets?: BrandSheet[];
    product?: Parameters<typeof unpack>[0];
    surfaceMaterials?: { contract?: { version?: number }; config?: MaterialConfig };
    $extensions?: Brand['$extensions'];
  };
  if (parsed?.format !== 'alma.product' || ![1, 2, 3].includes(parsed.version)) {
    throw new Error('Choose a Product JSON file exported from Brand docs.');
  }
  const surfaceMaterials: MaterialConfig | undefined = parsed.surfaceMaterials?.config;
  if (parsed.surfaceMaterials !== undefined) {
    if (parsed.surfaceMaterials?.contract?.version !== 1 || !surfaceMaterials) throw Error('Invalid surfaceMaterials.contract.version or config');
    validateMaterials(surfaceMaterials);
  }
  const extension = {
    ...(surfaceMaterials ? { surfaceMaterials } : {}),
    ...(Object.hasOwn(parsed, '$extensions') ? { $extensions: parsed.$extensions } : {}),
  };
  const product = parsed.product === undefined ? undefined : unpack(parsed.product);
  for (const layer of [product?.extends, product]) {
    if (!layer) continue;
    for (const [id, defaults] of Object.entries(layer.defaults)) {
      if (defaults.treatment === 'opaque') defaults.treatment = treatmentValue(id, 'treatment', 'opaque', defaults.intent === 'plain');
    }
    for (const [key, assignments] of Object.entries(layer.overrides)) {
      const definition = get(layer.definitions, key) ?? get(product?.extends?.definitions, key);
      for (const part of definition?.parts ?? []) {
        const address = part.id + '.treatment';
        if (assignments[address] === 'opaque') assignments[address] = treatmentValue(part.component, 'treatment', 'opaque',
          assignments[part.id + '.intent'] === 'plain');
      }
    }
  }
  const ids = new Set<string>();
  const validId = (id: unknown) => typeof id === 'string' && /^[a-z0-9-]+$/i.test(id) && !ids.has(id);
  function readItem(row: BrandItem, index: number): BrandItem {
    const axes = importAxes.get(row?.component);
    if (!axes || !validId(row.id) || typeof row.name !== 'string' || typeof row.annotation !== 'string'
      || !row.axes || typeof row.axes !== 'object' || Array.isArray(row.axes)) {
      throw new Error('Invalid component set at position ' + (index + 1) + '.');
    }
    ids.add(row.id);
    const selection: Selection = {};
    for (const [key, values] of Object.entries(row.axes)) {
      const axis = axes.find(axis => axis.key === key);
      if (!axis || !Array.isArray(values) || !values.length || values.length !== new Set(values).size) {
        throw new Error('Unsupported values for ' + row.component + '.' + key + '.');
      }
      const normalized = values.map(value => treatmentValue(row.component, key, value, row.axes.intent?.[0] === 'plain'));
      if (!normalized.every(value => axis.choices.includes(value))) throw new Error('Unsupported values for ' + row.component + '.' + key + '.');
      selection[key] = [...new Set(normalized)];
    }
    if (selection.intent?.includes('debug') && selection.prominence?.some(value => value !== 'high')) {
      throw new Error('Debug requires high prominence.');
    }
    if (selection.invalid?.includes(true) && selection.success?.includes(true)) {
      throw new Error('A field cannot be both invalid and successful.');
    }
    const result: BrandItem = { id: row.id, component: row.component, name: row.name, annotation: row.annotation, axes: selection };
    if (row.definitionId !== undefined) {
      if (!product || !get(mergeLayer(product).definitions, row.definitionId) || row.parts || row.slots || Object.keys(selection).length)
        throw Error('Invalid composition reference ' + row.definitionId);
      result.definitionId = row.definitionId;
    }
    Object.assign(result, readCompositionTree(row));
    return result;
  }
  if (parsed.version === 1) {
    if (!Array.isArray(parsed.items)) throw new Error('Missing product items.');
    const items = parsed.items.map((row: BrandItem & { x: number; y: number }, index: number) => {
      const item = readItem(row, index);
      if (!Number.isSafeInteger(row.x) || !Number.isSafeInteger(row.y)) throw new Error('Invalid frame position.');
      return { ...item, x: row.x, y: row.y };
    });
    return upgradeBrand({ version: 1, items });
  }
  function readGroup(group: BrandGroup): BrandGroup {
    if (!validId(group?.id) || typeof group.title !== 'string' || typeof group.description !== 'string'
      || !Array.isArray(group.items) || !group.items.length) throw new Error('Invalid product group.');
    const { id, title, description } = group;
    ids.add(id);
    return { id, title, description, items: group.items.map(readItem) };
  }
  const source = parsed.version === 2 ? [{ id: 'sheet-main', title: 'Product', sections: parsed.sections }] : parsed.sheets;
  if (!Array.isArray(source) || !source.length) throw new Error('Missing product sheets.');
  const sheets = source.map(sheet => {
    if (!validId(sheet?.id) || typeof sheet.title !== 'string' || !sheet.title.trim()
      || !Array.isArray(sheet.sections)) throw new Error('Invalid product sheet.');
    ids.add(sheet.id);
    const cells = new Set<string>();
    const sections = sheet.sections.map((section: BrandSection) => {
      if (!validId(section?.id) || typeof section.title !== 'string' || typeof section.description !== 'string'
        || !Number.isSafeInteger(section.row) || !Number.isSafeInteger(section.column) || !validSectionSize(section)
        || !Array.isArray(section.groups) || !section.groups.length) throw new Error('Invalid product section.');
      const { id, title, description, column, row, width, height } = section;
      const cell = column + '/' + row;
      if (cells.has(cell)) throw new Error('Two sections occupy the same grid cell.');
      cells.add(cell);
      ids.add(id);
      return { id, title, description, column, row, ...(width !== undefined && { width }),
        ...(height !== undefined && { height }), groups: section.groups.map(readGroup) };
    });
    return { id: sheet.id, title: sheet.title, sections };
  });
  if (product) {
    const context = { ...extension, catalog: withMaterials(productCatalog, surfaceMaterials), variants: variants(sheets), dimensions: dimensions ?? {} };
    const errors = validate(product, context).filter(i => !i.warning);
    if (errors.length) throw Error(errors.map(diagnostic).join('\n'));
    themePatch(product, context);
    return { version: 3, sheets, product, ...extension };
  }
  return { version: 3, sheets, ...extension };
}
