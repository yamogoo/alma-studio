import {recipeLength,isDerived} from './recipeLength'
import { bindingProblem, propertyKind } from '@alma-tokens/tokens/recipe-token-kinds';
import { logicalPadding, type RecipeRule, type RecipeOverrides, type Selection } from '@alma-tokens/tokens/recipe-styles';

export * from '@alma-tokens/tokens/recipe-styles';

// Only run on the new revision's owned copy. No rewriting of inherited or pinned sources.
export function migrateRecipePadding(overrides?: RecipeOverrides) {
  for (const entries of Object.values(overrides?.appearances ?? {}))
    for (const [id,rules] of Object.entries(entries)) if (!id.includes('.'))
      for (const rule of rules)
        for (const [part,decl] of Object.entries(rule.set)) rule.set[part] = logicalPadding(decl)
}

// Overrides accept fixed lengths only on geometry declarations. Keep arbitrary CSS out of project data.
const lengths = new Set([
  'height', 'minHeight', 'maxHeight', 'width', 'minWidth', 'maxWidth', 'gap', 'rowGap', 'columnGap',
  'padding', 'paddingBlockStart', 'paddingBlockEnd', 'margin', 'marginInline', 'marginBlock', 'marginTop',
  'marginBottom', 'iconSize', 'size', 'paddingInline', 'paddingInlineStart', 'paddingInlineEnd',
  'paddingBlock', 'borderRadius', 'borderWidth', 'strokeWidth', 'outlineWidth', 'outlineOffset',
]);

export function isPixelOverride(property: string, value: unknown): value is string {
  if (!lengths.has(property) || typeof value !== 'string' || !/^-?\d+(?:\.\d+)?px$/.test(value)) return false;
  const pixels = Number.parseFloat(value);
  return Number.isFinite(pixels) && (pixels >= 0 || property === 'outlineOffset');
}

export function recipeTokenProblem(property: string, source: string, slot?: string) {
  if (slot === 'placeholder' && (property !== 'color' || /\/(?:border|stroke|background)[^/]*$/i.test(source)))
    return 'Choose a placeholder foreground.';
  if(slot==='input'||slot==='placeholder'){
    if(source.startsWith('theme/default/archetypes/feedback/')&&source.endsWith('/foreground'))
      return 'Use the message part for supporting feedback.'
  }
  const boundary=['borderColor','strokeColor'].includes(property)
  if(boundary&&/\/foreground$/.test(source))return 'Choose a boundary token for the border.'
  if(property==='color'&&/\/(?:border(?:Low|Medium|High)?|stroke)$/.test(source))return 'Choose a foreground for text.'
  if(['input','placeholder'].includes(slot??'')&&/\/(description|supporting|message)\//.test(source))
    return 'Supporting text must remain on its registered part.'
  const kind = propertyKind(property);
  if (kind === 'color' && !source.startsWith('theme/default/') && !source.startsWith('themes/extends/')) return 'Choose a theme color.';
  if (!kind) return 'This property does not accept token overrides.';
  return bindingProblem(kind, source);
}

export function assertRecipeToken(property: string, source: string, slot?: string) {
  const problem = recipeTokenProblem(property, source, slot);
  if (problem) throw Error(property + ' — ' + problem);
}

export function sameSelector(a:Selection,b:Selection) {
  return Object.keys(a).length===Object.keys(b).length && Object.keys(a).every(key=>a[key]===b[key])
}

// The state predicate planner owns compound rules. Plain sparse patches are
// comparable only by inclusion of their registered facet predicates.
export function orderedPatches(rules:RecipeRule[]){
  const plain=rules.filter(r=>!r.condition)
  for(const [i,a] of plain.entries())for(const b of plain.slice(i+1)){
    if(Object.keys(a.when).some(k=>Object.hasOwn(b.when,k)&&a.when[k]!==b.when[k]))continue
    const includes=(left:Selection,right:Selection)=>Object.keys(right).every(k=>left[k]===right[k])
    if(includes(a.when,b.when)||includes(b.when,a.when))continue
    for(const [slot,fields] of Object.entries(a.set))for(const field of Object.keys(fields)){
      if(!Object.hasOwn(b.set[slot]??{},field))continue
      const union={...a.when,...b.when}
      if(!plain.some(r=>sameSelector(r.when,union)&&Object.hasOwn(r.set[slot]??{},field)))
        throw Error('Ambiguous recipe predicates for '+slot+'.'+field+' '+JSON.stringify(union))
    }
  }
  return [...plain.sort((a,b)=>Object.keys(a.when).length-Object.keys(b.when).length),...rules.filter(r=>r.condition)]
}

export function validateRecipeBindings(overrides?: RecipeOverrides) {
  if (overrides && overrides.version !== 1 && overrides.version !== 2) throw Error('Unsupported component override version')
  for (const entries of Object.values(overrides?.appearances ?? {})) {
    for (const [component, rules] of Object.entries(entries)) for (const [index,{when,set}] of rules.entries()) {
      const compound = rules[index].condition !== undefined || rules[index].id !== undefined
      if (compound && (overrides?.version !== 2 || component.includes('.')))
        throw Error('Compound states require a version 2 component recipe')
      for(const [other,earlier] of rules.entries()){
        // Overlap between two predicates requires the owner's normalized domain.
        if (other === index || earlier.condition || (!compound && other > index)) continue
        if(!earlier.locked || Object.entries(earlier.when).some(([key,value])=>when[key] && when[key]!==value))continue
        for(const [slot,styles] of Object.entries(set))for(const property of Object.keys(styles))
          if(Object.hasOwn(earlier.set[slot]??{},property))throw Error('Locked property '+component+'.'+slot+'.'+property)
      }
      for (const [slot, styles] of Object.entries(set)) for (const [property, value] of Object.entries(styles)) {
        if (isPixelOverride(property, value)) continue;
        if(isDerived(value)){
          if(component.includes('.'))throw Error('Derived geometry needs a registered component')
          recipeLength(value,undefined,property)
          continue
        }
        if (typeof value !== 'object' || !value || !('token' in value) || typeof value.token !== 'string' || value.field)
          throw Error('Expected a token reference or valid geometry length for ' + component + '.' + slot + '.' + property);
        const problem = recipeTokenProblem(property, value.token, slot);
        if (problem) throw Error(component + '.' + slot + '.' + property + ' — ' + problem);
      }
    }
  }
}
