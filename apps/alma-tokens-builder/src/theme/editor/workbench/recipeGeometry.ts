import { recipeGeometryReference } from '../componentRecipes';
import type { ThemeBuilderConfig } from '../domain';
import { isPixelOverride, selectRecipeStyles, type Selection, type StyleValue } from '../recipeStyles';
import { CONCRETE_COMPONENTS, RECIPES } from '../tokenArchitecture';
import { recipeAxes, recipeSelection, type RecipeBinding, type RecipeContext } from './recipeMatrix';
import type { Variant } from './specifications';
import { tokenLabel } from './recipeTokenSearch';

export interface GeometryBinding extends RecipeBinding {
  when: Selection;
  pixels?: number;
}
export interface GeometryCell {
  slot: string;
  property: string;
  group: string;
  binding: GeometryBinding;
  path: string;
  value: number;
  detail: string;
  calculated?: boolean;
}
export interface RecipeGeometryMatrix extends RecipeContext {
  cells: GeometryCell[];
}

type Length = Pick<GeometryCell, 'value' | 'path' | 'detail' | 'calculated'>;

// Evaluate the same length expressions used in the size rules, retaining their source for the picker.
function length(ref: StyleValue, resolve: (path: string) => number, local: (path: string) => string): Length | undefined {
  if (typeof ref === 'number') return { value: ref, path: '', detail: String(ref), calculated: true };
  if (typeof ref !== 'object' || 'input' in ref) return;
  if ('token' in ref) {
    const path = local(ref.token);
    return { value: resolve(path), path, detail: tokenLabel(path) };
  }
  const symbols: Partial<Record<typeof ref.op, string>> = { add: '+', subtract: '−', divide: '÷', multiply: '×' };
  const op = symbols[ref.op];
  if (!op || ref.args.length !== 2) return;
  const a = length(ref.args[0], resolve, local);
  const b = length(ref.args[1], resolve, local);
  if (!a || !b) return;
  const value = ref.op === 'add' ? a.value + b.value : ref.op === 'subtract' ? a.value - b.value :
    ref.op === 'multiply' ? a.value * b.value : a.value / b.value;
  return { value, calculated: true, path: a.path || b.path, detail: '(' + a.detail + ' ' + op + ' ' + b.detail + ')' };
}

export function recipeGeometryMatrix(id: 'button' | 'input', variant: Variant, density: string, appearance: string,
  state: string, config: ThemeBuilderConfig, available: { has(path: string): boolean },
  resolve: (path: string) => number): RecipeGeometryMatrix | undefined {
  const component = CONCRETE_COMPONENTS.find(item => item.id === id)!;
  const { styles } = RECIPES.find(item => item.id === component.recipe)!;
  const size = variant.Size;
  if (!styles.size[size]) return;
  const selection = recipeSelection(id, variant, styles.defaults, density, { ...recipeAxes(id, variant), state });
  const current = selectRecipeStyles(styles, selection);
  const focused = selectRecipeStyles(styles, { ...selection, state: 'focused' });
  const rules = config.components.recipeOverrides?.appearances[appearance]?.[component.recipe] ?? [];
  const local = (path: string) => recipeGeometryReference(component, path, available);
  const cells: GeometryCell[] = [];
  function add(slot: string, property: string, group: string, source = current[slot]?.[property]) {
    if (source === undefined) return;
    const when: Selection = { size };
    if (group === 'Focus') when.state = 'focused';
    const binding: GeometryBinding = { slot, property, when };
    const harmonic = property === 'borderRadius' && selection.radiusStrategy === 'harmonic';
    const base = harmonic ? styles.size[size].root.borderRadius : source;
    let metric = length(base, resolve, local);
    if (!metric) return;
    if (harmonic) metric = { ...metric, calculated: true, detail: 'Harmonic · ' + metric.detail };
    rules.forEach((rule, index) => {
      // A previously authored shorthand supplies both edges until a longhand replaces it.
      const inheritedEdge = property.startsWith('paddingInline') && rule.set[slot]?.[property] === undefined;
      const value = rule.set[slot]?.[inheritedEdge ? 'paddingInline' : property];
      if (value === undefined || !Object.entries(rule.when).every(([key, choice]) =>
        (when[key] ?? selection[key]) === choice)) return;
      if (isPixelOverride(property, value)) binding.pixels = Number.parseFloat(value);
      else if (typeof value === 'object' && 'token' in value) {
        metric = length(value, resolve, path => path)!;
        delete binding.pixels;
      } else return;
      binding.override = !inheritedEdge && Object.keys(rule.when).length === Object.keys(when).length &&
        Object.keys(when).every(key => Object.hasOwn(rule.when, key)) ? index : undefined;
    });
    cells.push({ slot, property, group, binding, ...metric, value: binding.pixels ?? metric.value });
  }
  for (const key of ['height', 'minHeight', 'paddingInlineStart', 'paddingInlineEnd', 'paddingBlock', 'gap', 'borderRadius',
    'borderWidth', 'strokeWidth']) {
    const source = current.root[key] ?? (key.startsWith('paddingInline') ? current.root.paddingInline : undefined);
    add('root', key, 'Container', source);
  }
  for (const key of ['paddingInlineStart', 'paddingInlineEnd']) add('input', key, 'Input');
  for (const key of ['width', 'height']) add('icon', key, 'Icon');
  for (const key of ['outlineWidth', 'outlineOffset']) add('root', key, 'Focus', focused.root[key]);
  return { id: component.recipe, appearance, size, cells };
}
