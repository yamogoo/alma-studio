import { backgroundCssName, parentSurface, type BackgroundTarget } from '@alma-tokens/tokens/backgrounds';
import { backgroundTarget } from '../backgroundLayers';
import { assertCssFragment, assertCssTokenName } from '@alma-tokens/core-tokens/css-scopes';
import type { ComponentRecipeRecord } from '../componentRecipes';
import type { SlotStyles, StyleValue } from '../recipeStyles';
import { segment } from './naming';
import { fail } from './types';

const operators = { add: '+', subtract: '-', multiply: '*', divide: '/' };

/** Publish the projected slot values in recipe order. Consumers still own selection and markup. */
export function recipeCss(recipes: ComponentRecipeRecord[], names: Map<string, string>, prefix: string, targets: ReadonlySet<BackgroundTarget> = new Set()): string {
  const scope = segment(prefix, 'recipes');
  const namespace = '--' + scope + '-recipe';
  const inputs = new Set<string>();
  const declarations = new Set<string>();
  const blocks = recipes.map(({ id, styles, contract }) => {
    const root = namespace + '-' + segment(id, id);
    const lines: string[] = [];
    function put(path: string[], value: string) {
      const name = assertCssTokenName([root, ...path.map(key => segment(key, id))].join('-'));
      if (declarations.has(name)) fail('css-name-collision', id, `Duplicate recipe property ${name}.`, 'Use distinct recipe paths.');
      declarations.add(name);
      lines.push(`  ${name}: ${assertCssFragment(value)};`);
    }
    function css(value: StyleValue): string {
      if (typeof value !== 'object') {
        // A bare CSS-wide keyword would apply to the custom property itself.
        if (value === 'inherit') {
          inputs.add(namespace + '-keyword');
          return `var(${namespace}-keyword, inherit)`;
        }
        return String(value);
      }
      if ('token' in value) {
        const name = names.get(value.token);
        if (!name) fail('missing-target', id, `Missing recipe dependency ${value.token}.`, 'Include the referenced token.');
        return `var(${name})`;
      }
      if ('input' in value) {
        const name = root + '-input-' + segment(value.input, id);
        inputs.add(name);
        return `var(${name})`;
      }
      const args = value.args.map(css);
      if (value.op === 'linearGradient') {
        const stops = [args[0]];
        for (let i = 1; i < args.length; i += 2) stops.push(args[i] + ' ' + args[i + 1]);
        return `linear-gradient(${stops.join(', ')})`;
      }
      if (value.op === 'min' || value.op === 'max') {
        // Radius bounds compare lengths, including the unitless zero in portable recipes.
        return `${value.op}(${args.map(arg => arg === '0' ? '0px' : arg).join(', ')})`;
      }
      return `calc(${args.join(' ' + operators[value.op] + ' ')})`;
    }
    function slots(path: string[], source: SlotStyles) {
      for (const [slot, properties] of Object.entries(source))
        for (const [property, value] of Object.entries(properties)) {
          put([...path, slot, property], css(value));
          if (!targets.size || property !== 'background' || typeof value !== 'object' || !('token' in value)) continue;
          const target = backgroundTarget(value.token, contract?.id);
          const owner = target && (targets.has(target) ? target : parentSurface(target));
          if (!owner || !targets.has(owner)) continue;
          const effect = backgroundCssName(owner, scope);
          for (const part of ['image', 'size', 'repeat']) put([...path, slot, 'background' + part], `var(${effect}-${part})`);
          put([...path, slot, 'backgroundposition'], 'center');
        }
    }
    if (styles.partial) put(['partial'], 'true');
    for (const [axis, value] of Object.entries(styles.defaults)) put(['default', axis], value);
    put(['choices', 'size'], Object.keys(styles.size).join(' '));
    put(['state', 'priority'], styles.statePriority.join(' '));
    slots(['base'], styles.base);
    for (const [size, values] of Object.entries(styles.size)) slots(['size', size], values);
    for (const [axis, choices] of Object.entries(styles.variants)) {
      put(['choices', axis], Object.keys(choices).join(' '));
      for (const [choice, values] of Object.entries(choices)) slots(['variant', axis, choice], values);
    }
    for (const state of styles.statePriority) slots(['state', state], styles.states[state]);
    for (const { when, set } of styles.compoundVariants) slots(['compound', ...Object.entries(when).flat()], set);

    // Recompute references on scope boundaries and where consumers supply local measurements.
    const selector = `:root, [data-theme], [data-density], [data-platform], [data-viewport], [data-${scope}-recipe="${id}"]`;
    return `${assertCssFragment(selector)} {\n${lines.join('\n')}\n}`;
  });
  if (inputs.size) blocks.unshift(`:root {\n${[...inputs].map(name => `  ${name}: initial;`).join('\n')}\n}`);
  return '/* Component recipes */\n' + blocks.join('\n\n') + '\n';
}
