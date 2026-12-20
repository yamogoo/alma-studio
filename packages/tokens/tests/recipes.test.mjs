import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import test from 'node:test';
import * as sass from 'sass';

const tokenRoot = fileURLToPath(new URL('..', import.meta.url));
const recipesRoot = path.join(tokenRoot, 'scss/recipes');
const logger = { warn() {}, debug() {} };

function compile(source, options = {}) {
  return sass.compileString(source, { loadPaths: [tokenRoot], logger, ...options });
}

for (const theme of ['light', 'dark']) {
  test(`${theme} theme resolves control states, overlay and checker colors`, () => {
    const controls = ['primary', 'primary-inverse', 'secondary', 'secondary-inverse']
      .flatMap(tone => ['hover', 'pressed'].map(state => `$control-surface-${tone}-${state}`));
    const expressions = [...controls,
      'get($menu, "tone.default.state.default.background-color")',
      'get($tooltip, "tone.primary.state.default.background")',
      'get($action-sheet, "tone.primary.state.default.elevation.color")',
      'get($swatch-checker, "base.light")',
      'get($swatch-checker, "base.dark")',
    ];
    const { css: probe } = compile(`
      @use "scss/tokens" as *;
      @use "scss/core" as *;
      .probe { ${expressions.map((value, i) => `sample-${i}: ${value};`).join('\n')} }
    `);
    const { css } = compile(`@use "scss/runtime/theme/${theme}";`);
    const definitions = new Map([...css.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)]
      .map(([, name, value]) => [name, value]));
    const references = value => [...value.matchAll(/var\(\s*(--[\w-]+)/g)].map(match => match[1]);
    function resolve(name, ancestors = []) {
      assert.ok(definitions.has(name), `${theme}: missing ${name}`);
      assert.ok(!ancestors.includes(name), `${theme}: cyclic reference to ${name}`);
      for (const reference of references(definitions.get(name))) resolve(reference, [...ancestors, name]);
    }
    const values = probe.match(/\.probe\s*\{([^}]+)\}/)?.[1];
    assert.ok(values);
    for (const reference of references(values)) resolve(reference);
  });
}

test('every recipe is exported once and follows the shared axis model', () => {
  const names = [];
  compile(`
    @use "sass:meta";
    @use "scss/recipes" as recipes;
    @each $name, $recipe in meta.module-variables("recipes") {
      @if meta.type-of($recipe) == "map" {
        $checked: recipes.define-recipe($recipe);
        $captured: capture($name);
      }
    }
  `, { functions: { 'capture($name)': ([name]) => {
    names.push(name.assertString().text);
    return sass.sassNull;
  } } });

  const expected = readdirSync(recipesRoot)
    .filter(file => file.endsWith('.scss') && !file.startsWith('_'))
    .map(file => path.basename(file, '.scss').toLowerCase());
  assert.deepEqual(names.map(name => name.replaceAll('-', '').toLowerCase()).sort(), expected.sort());
});

test('selection and interaction state remain independent', () => {
  const { css } = compile(`
    @use "sass:map";
    @use "scss/recipes/model";
    $recipe: model.define-recipe((
      base: (z-index: 20),
      size: (md: (height: 20px)),
      variant: (compact: (size: (md: (width: 40px)))),
      tone: (primary: (selection: (
        inactive: (state: (default: (bg: red), hover: (bg: blue))),
        active: (state: (default: (bg: green), hover: (bg: purple)))
      )))
    ));
    .example {
      height: map.get($recipe, size, md, height);
      width: map.get($recipe, variant, compact, size, md, width);
      background: map.get($recipe, tone, primary, selection, active, state, hover, bg);
    }
  `);
  assert.match(css, /height: 20px/);
  assert.match(css, /width: 40px/);
  assert.match(css, /background: purple/);
});

const invalid = [
  ['unscoped root properties', '(height: 20px)', /unconditional properties belong in base/],
  ['unreserved geometry in base', '(base: (checker: (size: 4px)))', /reserve size.md/],
  ['unreserved geometry in variants', '(variant: (default: (width: 40px)))', /reserve size.md/],
  ['properties before states', '(tone: (primary: (bg: (default: red))))', /explicit state/],
  ['implicit states', '(size: (md: (knob: (hover: (width: 20px)))))', /explicit state/],
  ['axes hidden inside parts', '(size: (md: (knob: (size: (sm: (width: 20px))))))', /axes must precede/],
  ['reversed axes', '(state: (hover: (tone: (primary: (bg: red)))))', /canonical axis order/],
  ['compound state names', '(state: (active-hover: (bg: red)))', /unsupported state/],
  ['legacy muted state', '(state: (muted: (bg: red)))', /unsupported state/],
  ['implicit muted state', '(size: (md: (knob: (muted: (opacity: 0.5)))))', /explicit state/],
  ['unknown selections', '(selection: (checked: (width: 20px)))', /unsupported selection/],
  ['empty recipes', '()', /non-empty map/],
  ['null values', '(base: (opacity: null))', /must not be null/],
];

for (const [label, recipe, error] of invalid) {
  test(`rejects ${label}`, () => {
    assert.throws(() => compile(`@use "scss/recipes/model"; $recipe: model.define-recipe(${recipe});`), error);
  });
}

function filesIn(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? filesIn(file) : [file];
  });
}

test('authored recipes and semantic tokens derive visual values from Foundation', () => {
  const roots = ['recipes', 'semantic', 'abstracts', 'runtime/theme', 'runtime/static'];
  const literal = /(?<![\w-])-?(?:\d+(?:\.\d+)?|\.\d+)(?:px|rem|em|vh|vw|vmin|vmax|ms|s|deg)\b|#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|oklch)\(\s*\d|\brgba?\(\s*\$[\w-]+\s*,\s*\d|\bcubic-bezier\(|\b(?:z-index|font-weight|opacity(?:-from|-to)?|scale-(?:from|to))\s*:\s*-?\d/gi;
  const violations = [];
  for (const root of roots) {
    for (const file of filesIn(path.join(tokenRoot, 'scss', root)).filter(file => file.endsWith('.scss'))) {
      const source = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, comment => comment.replace(/[^\n]/g, ' '));
      for (const match of source.matchAll(literal)) {
        const line = source.slice(0, match.index).split('\n').length;
        violations.push(`${path.relative(tokenRoot, file)}:${line}: ${match[0]}`);
      }
    }
  }
  assert.deepEqual(violations, [], 'Use Foundation references for authored token values.');
  assert.match(readFileSync(path.join(recipesRoot, 'colorSwatch.scss'), 'utf8'), /border-radius:\s*\$stroke-3\b/);
});

const sourceRoot = fileURLToPath(new URL('../../.ds-vue-legacy/src', import.meta.url));
test('archived Vue and SCSS consumers compile against the canonical recipes', {
  skip: !existsSync(sourceRoot) && 'The local legacy archive is absent.',
}, () => {
  for (const file of filesIn(sourceRoot)) {
    if (!/\.(vue|scss)$/.test(file)) continue;
    const source = readFileSync(file, 'utf8');
    const styles = file.endsWith('.scss') ? [source] : [...source.matchAll(
      /<style\b[^>]*lang=["']scss["'][^>]*>([\s\S]*?)<\/style>/g,
    )].map(match => match[1]);
    for (const style of styles) {
      assert.doesNotThrow(() => compile(style, { url: pathToFileURL(file) }), path.relative(sourceRoot, file));
    }
  }
});
