import { collections, importStatement, searchKey } from '../src/theme/editor/icons/collections';
import { iconFullNames, iconNames } from 'alma-icons/metadata';
import { expect, it } from 'vitest';
import { iconColumns, iconGroups } from '../src/theme/editor/icons/iconColumns';
import { sections } from '../src/theme/editor/icons/iconLibrary';

const rows = sections.flatMap(section => section.rows);

it('places every current Alma icon in exactly one section and renders each standard SVG once', () => {
  expect(iconColumns).toHaveLength(7);
  expect(iconGroups.flatMap(group => group.names).sort()).toEqual([...iconNames].sort());
  expect(rows.flatMap(row => row.variants).filter(Boolean).sort()).toEqual([...iconFullNames].sort());
});

it('keeps the style and weight positions of incomplete rows and the mediaPlay spelling exception', () => {
  const variants = (name: string) => rows.find(row => row.name === name)!.variants;
  expect(variants('mediaPlay')[3]).toBe('mdeiaPlay_outline_400');
  expect(variants('download').slice(5)).toEqual(Array(5).fill(null));
  expect(variants('flameInversed')[5]).toBe('flameInversed_fill_100');
  expect(variants('pressure')[9]).toBeNull();
});

it.each(collections)('offers copyable named imports for $label', async ({ value }) => {
  const module = await import(value);
  const names = Object.keys(module.icons ?? module);
  expect(names.length).toBeGreaterThan(0);
  expect(names.every(name => typeof module[name] === 'function')).toBe(true);
  const match = names.find(name => searchKey(name).includes(searchKey('arrow-down')));
  expect(match).toBeDefined();
  expect(importStatement(match!, value)).toBe(`import { ${match} } from '${value}'`);
});
