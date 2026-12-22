import { appearanceReference } from '../../semanticPath';
import { recipeColorReference } from '../componentRecipes';
import type { ThemeBuilderConfig } from '../domain';
import { selectRecipeStyles, type Selection } from '../recipeStyles';
import { concreteAppearanceSlots, RECIPES } from '../tokenArchitecture';
import { recipeAxes, recipeSelection, type RecipeBinding, type RecipeContext } from './recipeMatrix';
import type { Variant } from './specifications';

export interface RecipeColorCell extends RecipeBinding {
  label: string;
  token: string;
  inherited: string;
}
export interface RecipeColorMatrix extends RecipeContext {
  rows: { when: Selection; cells: RecipeColorCell[] }[];
}

const channels = [
  ['Background', 'root', 'background'], ['Text', 'root', 'color'],
  ['Border', 'root', 'strokeColor'], ['Border', 'root', 'borderColor'],
  ['Focus ring', 'root', 'outlineColor'],
  ['Value', 'input', 'color'], ['Caret', 'input', 'caretColor'],
  ['Placeholder', 'placeholder', 'color'], ['Icon', 'icon', 'color'],
] as const;

export function recipeColorMatrix(id: 'button' | 'input', variant: Variant, density: string,
  appearance: string, tokens: ReadonlySet<string>, config: ThemeBuilderConfig): RecipeColorMatrix {
  const recipe = RECIPES.find(item => item.id.toLowerCase() === id)!;
  const { styles } = recipe;
  const bindings = concreteAppearanceSlots(id).map(binding => ({ ...binding, source: appearanceReference(binding.source) }));
  const local = recipeColorReference(id, bindings, tokens);
  const rules = config.components.recipeOverrides?.appearances[appearance]?.[recipe.id] ?? [];
  const axes = recipeAxes(id, variant);
  const rows = styles.statePriority.map(state => {
    const when = { ...axes, state };
    const selection = recipeSelection(id, variant, styles.defaults, density, when);
    const resolved = selectRecipeStyles(styles, selection);
    const cells: RecipeColorCell[] = [];
    for (const [label, slot, property] of channels) {
      const ref = resolved[slot]?.[property];
      if (!ref || typeof ref !== 'object' || !('token' in ref)) continue;
      const inherited = local(ref.token, slot);
      const cell: RecipeColorCell = { label: id === 'input' && label === 'Text' ? 'Container' : label, slot, property, inherited, token: inherited };
      rules.forEach((rule, index) => {
        const value = rule.set[slot]?.[property];
        if (!value || typeof value !== 'object' || !('token' in value) ||
            !Object.entries(rule.when).every(([key, choice]) => selection[key] === choice)) return;
        cell.token = value.token;
        cell.override = Object.keys(rule.when).length === Object.keys(when).length &&
          Object.keys(when).every(key => Object.hasOwn(rule.when, key)) ? index : undefined;
      });
      cells.push(cell);
    }
    return { when, cells };
  });
  return { id: recipe.id, appearance, size: variant.Size, rows };
}
