/** CSS variables are computed on the declaring element. A scope must redeclare
 * every inherited alias affected by that scope's changes. */
export type Declarations = Map<string, string>;
export const references = (value: string): string[] =>
  [...value.matchAll(/var\(\s*(--[\w-]+)/g)].map(match => match[1]!);

export function scopeDeclarations(base: Declarations, overrides: Declarations, boundaries: Iterable<string> = overrides.keys()): Declarations {
  const effective = new Map([...base, ...overrides]);
  const affected = new Set(boundaries);
  const dependents = new Map<string, Set<string>>();
  for (const [name, value] of effective) {
    for (const dependency of references(value)) {
      const members = dependents.get(dependency) ?? new Set<string>();
      members.add(name);
      dependents.set(dependency, members);
    }
  }
  for (const name of affected) {
    for (const dependent of dependents.get(name) ?? []) affected.add(dependent);
  }
  const result = new Map(overrides);
  for (const name of affected) {
    // A boundary may accept an externally overridden primitive. Only its
    // dependents need redeclaration unless the source explicitly overrides it.
    if (result.has(name) || !effective.has(name)) continue;
    if (references(effective.get(name)!).length) result.set(name, effective.get(name)!);
  }
  return result;
}

export function validateCssGraph(declarations: Declarations): Map<string, number> {
  const depths = new Map<string, number>();
  const visiting = new Set<string>();
  const depth = (name: string): number => {
    if (depths.has(name)) return depths.get(name)!;
    if (visiting.has(name)) throw new Error(`Circular CSS token dependency: ${[...visiting, name].join(' → ')}`);
    const value = declarations.get(name);
    if (value === undefined) throw new Error(`Unresolved CSS token: ${name}`);
    visiting.add(name);
    const deps = references(value);
    const result = deps.length ? 1 + Math.max(...deps.map(depth)) : 0;
    visiting.delete(name);
    depths.set(name, result);
    return result;
  };
  for (const name of declarations.keys()) depth(name);
  return depths;
}

export function declarationBlock(selector: string, definitions: Declarations, prefix = 'alma'): string {
  assertCssFragment(selector);
  for (const [name, value] of definitions) {
    assertCssTokenName(name);
    assertCssFragment(value);
  }
  const compare = new Intl.Collator('en', { numeric: true });
  const category = (name: string): number => {
    const local = name.startsWith(`--${prefix}-`) ? name.slice(prefix.length+3) : name;
    if (local.startsWith('color-palette-')) return 0;
    if (local.startsWith('color-role-')) return 2;
    if (local.startsWith('typography-')) return 3;
    if (local.startsWith('sizing-archetype-')) return 5;
    if (local.startsWith('color-')) return 4;
    return 1;
  };
  return `${selector} {\n${[...definitions].sort(([a], [b]) => category(a) - category(b) || compare.compare(a, b)).map(([name, value]) => `  ${name}: ${value};`).join('\n')}\n}`;
}

/** A token value or selector must occupy one syntactic CSS fragment. */
export function assertCssFragment(value: string, preprocessor = false): string {
  const groups: string[] = [];
  let quote: '"' | "'" | undefined;
  for (let index = 0; index < value.length; index++) {
    const character = value[index]!;
    if (character === '\\') {
      if (++index >= value.length) throw new Error('Incomplete CSS escape.');
      continue;
    }
    if (preprocessor && (character === '#' || character === '@') && value[index + 1] === '{') {
      throw new Error('Unsafe preprocessor interpolation.');
    }
    if (quote) {
      if (character === quote) quote = undefined;
      else if (character === '\n' || character === '\r' || character === '\f') throw new Error('Unescaped CSS string line break.');
      continue;
    }
    if (character === '"' || character === "'") {
      quote = character;
    } else if (character === '/' && value[index + 1] === '*') {
      const end = value.indexOf('*/', index + 2);
      if (end < 0) throw new Error('Unclosed CSS comment.');
      index = end + 1;
    } else if (preprocessor && character === '/' && value[index + 1] === '/' && !groups.length) {
      throw new Error('Unsafe preprocessor line comment.');
    } else if (character === '(' || character === '[') {
      groups.push(character === '(' ? ')' : ']');
    } else if (character === ')' || character === ']') {
      if (groups.pop() !== character) throw new Error('Unbalanced CSS fragment.');
    } else if (character === '{' || character === '}' || (character === ';' && !groups.length) || character === '\0') {
      throw new Error('Unsafe CSS declaration or selector fragment.');
    }
  }
  if (quote || groups.length) throw new Error('Unclosed CSS fragment.');
  return value;
}

export function assertCssTokenName(name: string): string {
  if (!/^[a-zA-Z0-9_\-\u0080-\u{10ffff}]+$/u.test(name)) throw new Error('Invalid CSS token name.');
  return name;
}
