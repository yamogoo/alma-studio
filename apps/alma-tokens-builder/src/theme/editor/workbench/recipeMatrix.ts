import type { ThemeBuilderConfig } from '../domain';
import { assertRecipeToken, isPixelOverride, type Selection } from '../recipeStyles';
import type { Variant } from './specifications';

export interface RecipeContext { id: string; appearance: string; size: string }
export interface RecipeBinding { slot: string; property: string; override?: number }

export function recipeAxes(id: 'button' | 'input', variant: Variant) {
  const axes: Selection = { treatment: variant.Treatment, intent: variant.Intent, prominence: variant.Prominence };
  if (id === 'input') {
    axes.validation = variant.Variant === 'error-outline' ? 'invalid' : variant.Variant === 'success-outline' ? 'success' :
      variant.Variant === 'warning-outline' ? 'warning' : 'none';
  }
  return axes;
}

export function recipeSelection(id: 'button' | 'input', variant: Variant, defaults: Selection, density: string, when: Selection) {
  const selection: Selection = { ...defaults, ...when, size: variant.Size, density, radiusStrategy: variant.RadiusStrategy ?? 'system' };
  if (id === 'button') {
    selection.insetInlineStart = variant.InsetInlineStart ?? defaults.insetInlineStart;
    selection.insetInlineEnd = variant.InsetInlineEnd ?? defaults.insetInlineEnd;
  }
  return selection;
}

// A cell edit is a normal component style patch. Reset only this property, even on a multi-slot rule.
export function setRecipeToken(config: ThemeBuilderConfig, matrix: RecipeContext, when: Selection,
  { slot, property, override }: RecipeBinding, token?: string | number) {
  if (typeof token === 'string' && token) assertRecipeToken(property, token);
  const value = typeof token === 'number' ? token + 'px' : token ? { token } : undefined;
  if (typeof value === 'string' && !isPixelOverride(property, value)) throw Error('Invalid pixel value for ' + property);
  const overrides = config.components.recipeOverrides ??= { version: 1, appearances: {} };
  const entries = overrides.appearances[matrix.appearance] ??= {};
  const rules = entries[matrix.id] ??= [];
  if (override !== undefined) {
    const rule = rules[override];
    delete rule.set[slot][property];
    if (!Object.keys(rule.set[slot]).length) delete rule.set[slot];
    if (!Object.keys(rule.set).length) rules.splice(override, 1);
  }
  if (value) rules.push({ when: { ...when }, set: { [slot]: { [property]: value } } });
  if (!rules.length) delete entries[matrix.id];
  if (!Object.keys(entries).length) delete overrides.appearances[matrix.appearance];
  if (!Object.keys(overrides.appearances).length) delete config.components.recipeOverrides;
}
