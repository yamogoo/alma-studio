import { globSync } from 'node:fs';
import { basename } from 'node:path';
import { expect, it } from 'vitest';

it('uses camelCase for Builder files and PascalCase for Vue components', () => {
  const files = globSync('{src,scripts,tests}/**/*.{ts,mts,js,mjs,scss,vue,json,svg}', {
    cwd: new URL('../', import.meta.url),
  });
  const invalid = files.filter(path => {
    const name = basename(path);
    if (name.endsWith('.vue')) return !/^[A-Z][a-zA-Z0-9]*\.vue$/.test(name);
    const stem = name.split('.')[0];
    const base = name.endsWith('.scss') ? stem.replace(/^_/, '') : stem;
    return !/^[a-z][a-zA-Z0-9]*$/.test(base);
  });
  expect(files.length).toBeGreaterThan(0);
  expect(invalid).toEqual([]);
});
