import { assertCssTokenName } from '@alma-tokens/core-tokens/css-scopes';
import { moveScaleStep } from '../colorScales';
import type { RecipeStyles } from '../recipeStyles';
import { isAlias, isObject, type SourceToken } from './types';

// Follow the resting fill to its role before resolving the role to a primitive.
// The step order is absolute and must not reverse when the theme changes.
export function splitButtonTones(styles: RecipeStyles, tokens: Map<string, SourceToken>,
  names: Map<string, string>, prefix: string, appearance: string, allowWithoutProminence = false, coreVersion = 44) {
  const scales = new Map<string, number[]>();
  const routes = new Map<string, string>();
  function outward(id: string, family: string, steps: number[], step: number) {
    if (coreVersion < 50 || tokens.get(id)?.metadata.family !== 'role') return '';
    const cached = routes.get(id);
    if (cached !== undefined) return cached;
    // Resolve the finite scale once at compilation. A role can have nonuniform stops.
    const center = steps.indexOf(step);
    const stops: string[] = [];
    for (let distance = 2; distance < steps.length; distance++) {
      for (const offset of [distance, -distance]) {
        const value = steps[center + offset];
        if (value === undefined) continue;
        const ref = names.get(family + value);
        if (ref) stops.push((offset > 0 ? 'darker' : 'lighter') + ' ' + ref);
      }
    }
    const route = stops.length ? ';--' + prefix + '-split-button-stops:' + stops.join(',') : '';
    routes.set(id, route);
    return route;
  }
  function palette(id: string, seen = new Set<string>()): string | undefined {
    const token = tokens.get(id);
    if (!token || seen.has(id)) return;
    if (token.metadata.family === 'palette' || token.metadata.family === 'role') return id;
    seen.add(id);
    const fill = token.variants?.appearance?.[appearance] ?? token.value;
    const source = isObject(fill) && Array.isArray(fill.components) ? fill.components[0] : fill;
    if (isAlias(source)) return palette(source.alias, seen);
    const colors = token.extensions?.['org.alma.colorCompositions'];
    const color = isObject(colors) && colors[appearance];
    if (isObject(color) && typeof color.colorRef === 'string') return palette(color.colorRef, seen);
  }

  const groups = new Map<string, string[]>();
  for (const { when, set } of styles.compoundVariants) {
    const fill = set.root?.background;
    if (when.state !== 'default' || !when.intent || !when.treatment || (!when.prominence && !allowWithoutProminence) ||
        !fill || typeof fill !== 'object' || !('token' in fill)) continue;
    const id = palette(fill.token);
    if (!id) continue;
    const family = id.slice(0, id.lastIndexOf('/') + 1);
    const step = Number(id.slice(family.length));
    let steps = scales.get(family);
    if (!steps) {
      steps = [...tokens.keys()].filter(key => key.startsWith(family))
        .map(key => Number(key.slice(family.length))).filter(Number.isFinite).sort((a, b) => a - b);
      scales.set(family, steps);
    }
    const darker = names.get(family + moveScaleStep(step, 1, steps));
    const lighter = names.get(family + moveScaleStep(step, -1, steps));
    if (!darker || !lighter) continue;
    const body = '--' + prefix + '-split-button-darker:var(' + darker + ');--' + prefix + '-split-button-lighter:var(' + lighter + ')' + outward(id, family, steps, step);
    const selectors = groups.get(body) ?? [];
    const attributes = ['intent', 'treatment', 'prominence'].filter(axis => when[axis]).map(axis =>
      '[data-' + axis + '="' + assertCssTokenName(when[axis]) + '"]').join('');
    selectors.push('.' + prefix + '-split-button__main' + attributes + '+.' + prefix + '-split-button__separator');
    groups.set(body, selectors);
  }
  return [...groups].map(([body, selectors]) => selectors.join(',') + '{' + body + '}').join('\n');
}
