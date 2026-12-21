import { materialFields, materialRanges, materialOwners, materialParts, presets, resolveMaterial, type MaterialConfig, type MaterialOwner } from '@alma-tokens/tokens/materials';
import api from 'virtual:alma-component-api';
import { defaultTheme, defineTheme, type AlmaThemeOverrides } from '@alma-tokens/ds-vue/theme';
import { entries, isPresentationAxis, liveItem, sectionItems, type BrandSheet } from '../brand';
import { isSizingAxis } from '../contentSizing';
import { acceptsSlot, slotsByComponent } from '../slots';
import type { Axis as ProductAxis } from '../axes';
import type { CatalogId } from '../../catalog/entries';
import { get, mergeLayer, type Catalog, type Context, type Product, type Values } from './model';

// Metadata is read on the builder side. The evaluator only sees JSON.
export function createCatalog(axes: Map<CatalogId, ProductAxis[]>): Catalog {
  const result: Catalog = {};
  for (const [id, entry] of entries) {
    const meta = api[entry.name];
    const defaults: Values = defaultTheme.components[entry.name as keyof typeof defaultTheme.components] ?? {};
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
    if (meta.props.some(p => p.name === 'disabled' && p.type === 'boolean'))
      result[id].axes.disabled ??= { choices: [false, true] };
  }
  return withMaterials(result);
}
export function withMaterials(catalog: Catalog, config: MaterialConfig = {}) {
  const result = { ...catalog };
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
export function themePatch(product: Product, ctx: Context) {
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
