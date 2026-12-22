import { materialFields, materialRanges, materialOwners, materialParts, presets, resolveMaterial, type MaterialConfig, type MaterialOwner } from '@alma-tokens/tokens/materials';
import api from 'virtual:alma-component-api';
import { defaultTheme, defineTheme, type AlmaThemeOverrides } from '@alma-tokens/ds-vue/theme';
import { entries, isPresentationAxis, liveItem, sectionItems, type BrandSheet } from '../brand';
import { isSizingAxis } from '../contentSizing';
import { acceptsSlot, slotsByComponent } from '../slots';
import type { Axis as ProductAxis } from '../axes';
import type { CatalogId } from '../../catalog/entries';
import { get, mergeLayer, slotIcons, type Axis, type Catalog, type Context, type Product, type Values } from './model';

// Additional Vue inputs outside the finite presentation axes. Keep structural
// props, URLs, callbacks, object values and host-owned controls inspectable only.
function previewInput(id: string, prop: typeof api[string]['props'][number]): Axis | undefined {
  const { name, type, choices, description } = prop;
  if (['src', 'href', 'to', 'target', 'as', 'role', 'driver', 'icon', 'name', 'materialOverrides'].includes(name)) {
    if (!(id === 'input' && name === 'as')) return;
  }
  if (name === 'type' && id === 'input') return { choices: ['text', 'search', 'email', 'number', 'password', 'tel', 'url'], description };
  if (choices?.length) return { choices, description };
  if (type === 'boolean') return { choices: [false, true], description };
  if (type === 'number' && ['min', 'max', 'step', 'value', 'modelValue', 'defaultValue'].includes(name))
    return { choices: [], scalar: 'number', description };
  if (type === 'string' && /(?:label|title|placeholder|description|alt|message|text|hint)$/i.test(name))
    return { choices: [], scalar: 'text', description };
  if (['input', 'textInput', 'textarea', 'passwordInput'].includes(id) && ['modelValue', 'defaultValue'].includes(name))
    return { choices: [], scalar: type.includes('number') ? 'textOrNumber' : 'text', description };
}

// Metadata is read on the builder side. The evaluator only sees JSON.
export function createCatalog(axes: Map<CatalogId, ProductAxis[]>): Catalog {
  const result: Catalog = {};
  for (const [id, entry] of entries) {
    const meta = api[entry.name];
    const defaults: Values = id === 'inputGroup' || id === 'inputOTP' ? defaultTheme.components.Input
      : defaultTheme.components[entry.name as keyof typeof defaultTheme.components] ?? {};
    const required = meta.props.filter(prop => prop.required && !(id === 'popover' && prop.name === 'title') && !(['iconButton', 'switch'].includes(id) && prop.name === 'label')).map(prop => prop.name);
    // Inline declares its default outlet in the template.
    const slots = (slotsByComponent.get(id) ?? []).filter(s => !s.managed).map(s => s.key);
    if (id === 'card') slots.push('header', 'content', 'footer');
    if (id === 'inline' && !slots.includes('default')) slots.push('default');
    result[id] = { name: entry.name, group: entry.group, required, axes: {},
      outlets: Object.fromEntries(slots.map(key => [key, [...entries.keys()].filter(child => acceptsSlot(id, key, child))])) };
    for (const a of axes.get(id) ?? []) {
      const prop = meta.props.find(row => row.name === a.key) ??
        (id === 'textInput' || id === 'passwordInput' ? api.Input.props.find(row => row.name === a.key) : undefined);
      if (isSizingAxis(a.key)) {
        result[id].axes[a.key] = { choices: a.choices, description: a.key === 'iconSize'
          ? 'Icon size from the theme or a fixed pixel value' : 'Typography style from the project' };
        continue;
      }
      if (!prop || ['type', 'name', 'label', 'modelValue'].includes(a.key)) continue;
      if (!isPresentationAxis(a.key)) {
        // An omitted flag must leave the live control in charge, particularly for hover/focus.
        result[id].axes[a.key] = { choices: [...new Set(a.choices)], description: prop.description };
        continue;
      }
      const initial = get(defaults, a.key) ?? a.choices.find(v => JSON.stringify(v) === prop.default || "'" + v + "'" === prop.default);
      result[id].axes[a.key] = { choices: [...new Set(a.choices)], description: prop.description,
        ...(initial !== undefined ? { initial } : {}), ...((id === 'icon' || id === 'almaBrand') && a.key === 'size' ? { dimension: true } : {}) };
    }
    result[id].props = Object.fromEntries(meta.props.filter(p => !p.deprecated).map(prop => [prop.name, {
      type: prop.type, required: prop.required, default: prop.default, input: result[id].axes[prop.name] ? undefined : previewInput(id, prop),
    }]));
    const axesForPart = result[id].axes;
    const text: Axis = { scalar: 'text', choices: [] };
    const flag: Axis = { choices: [false, true] };
    if (id === 'container') result[id].passesThemes = true;
    if (id === 'codeBlock' || id === 'code') {
      result[id].themeDomains = ['ui', 'syntax'];
      Object.assign(axesForPart,{code:text,language:text,title:text});
    }
    if (id === 'text') axesForPart.as = { choices: ['span', 'p', 'h1', 'h2', 'h3', 'small'] };
    if (id === 'label') axesForPart.for = text;
    if (id === 'link') axesForPart.href = text;
    if (id === 'almaBrand') axesForPart.decorative = flag;
    if (id === 'input' || id === 'passwordInput') {
      Object.assign(axesForPart, { name: text, autocomplete: { choices: ['username','email','name','current-password','new-password','off'] },
        required: flag, disabled: flag, minlength: { scalar: 'number', choices: [] }, maxlength: { scalar: 'number', choices: [] } });
      if (id === 'input') {
        axesForPart.type = previewInput(id, meta.props.find(p => p.name === 'type')!)!;
        axesForPart.placeholder = text;
      }
      else Object.assign(axesForPart, { showLabel: text, hideLabel: text });
    }
    if (meta.props.some(p => p.name === 'disabled' && p.type === 'boolean'))
      axesForPart.disabled ??= { choices: [false, true] };
    // Only audited native / Ark adapters can opt into behavioral projections.
    if (axesForPart.disabled && ['button', 'iconButton', 'splitButton', 'input', 'checkbox', 'radioButton', 'select', 'switch', 'toggle'].includes(id)) {
      axesForPart.disabled.capability = { id: 'disabled', property: 'disabled', value: true };
      if (axesForPart.state?.choices.includes('disabled'))
        axesForPart.state.capability = { id: 'disabled', property: 'disabled', value: 'disabled' };
    }
    if (id === 'input' || id === 'button' || id === 'iconButton') {
      result[id].members = { events: meta.events.map(e => e.name), slots: meta.slots.map(s => s.name),
        models: meta.events.filter(e => e.name.startsWith('update:')).map(e => e.name.slice(7)) };
    }
    if (id === 'input') {
      result[id].publish = [
        'size', 'intent', 'treatment', 'prominence', 'radiusStrategy',
        'modelValue', 'defaultValue', 'type', 'placeholder', 'name', 'autocomplete', 'required', 'minlength', 'maxlength',
        'disabled', 'readonly', 'invalid', 'success', 'warning',
      ];
    }
    if (id === 'button' || id === 'iconButton') {
      result[id].publish = ['size', 'intent', 'treatment', 'prominence', 'disabled', 'type', 'label'];
      if (id === 'iconButton') {
        const glyphs = meta.props.find(p => p.name === 'name')?.choices ?? [...slotIcons];
        if (glyphs?.length) {
          axesForPart.name = { choices: glyphs };
          result[id].publish!.push('name');
        }
      }
      const type = result[id].props?.type?.input;
      if (type) axesForPart.type = { ...type, initial: 'button' };
    }
  }
  return withMaterials(result);
}
export function withMaterials(catalog: Catalog, config: MaterialConfig = {}) {
  const result = { ...catalog };
  if (catalog.container) {
    const material = { choices: ['none', ...Object.keys(presets(config))] };
    result.container = { ...catalog.container, axes: { ...catalog.container.axes, material } };
  }
  for (const owner of materialOwners) {
    const id = owner[0].toLowerCase() + owner.slice(1);
    const entry = catalog[id];
    const locked = config.materialRecipes?.[owner]?.locked;
    const initial = resolveMaterial(config, owner, 'light').id;
    const choices = ['none', ...Object.keys(presets(config))];
    result[id] = { ...entry, axes: { ...entry.axes, material: {
      choices, recipeLocked: locked?.material, ...(initial ? { initial } : {}), description: owner + '.' + materialParts[owner] + ' · preset ID',
    } } };
    for (const field of materialFields) {
      const range = materialRanges[field];
      result[id].axes[field] = { range, recipeLocked: locked?.[field], choices: [range.min, range.max],
        description: 'materialOverrides.' + field + ' · ' + range.unit };
    }
  }
  return result;
}
export function variants(sheets: BrandSheet[]): Context['variants'] {
  return Object.fromEntries(sheets.flatMap(s => s.sections.flatMap(sectionItems))
    .filter(i => !i.definitionId && Object.keys(liveItem(i).axes).length)
    .map(i => [i.id, { name: i.name, component: i.component, axes: liveItem(i).axes }]));
}
export function themePatch(product: Product, ctx: Pick<Context, 'catalog' | 'surfaceMaterials'>) {
  const components: Record<string, { defaults: Values }> = {};
  for (const [key, entry] of Object.entries(ctx.surfaceMaterials?.components ?? {}))
    components[key] = { defaults: { ...entry.defaults } };
  for (const [id, patch] of Object.entries(mergeLayer(product).defaults)) {
    const name = ctx.catalog[id]?.name;
    const base: Values = defaultTheme.components[name as keyof typeof defaultTheme.components];
    if (!base) continue;
    const defaults: Values = { ...components[name]?.defaults };
    for (const [key, value] of Object.entries(patch)) {
      if ((Object.hasOwn(base, key) || (key === 'material' && materialOwners.includes(name as MaterialOwner))) && typeof value !== 'object' && !(name === 'Icon' && typeof value === 'number')) defaults[key] = value;
    }
    components[name] = { defaults };
  }
  const patch: AlmaThemeOverrides = { ...ctx.surfaceMaterials, components };
  defineTheme({ name: 'ProductDS', ...patch });
  return patch;
}
