import { describe, expect, it } from 'vitest';
import { defaultConfig } from '../src/theme/editor/domain';
import { normalizeEditorConfig } from '../src/theme/editor/store';
import { parseTokenJson } from '../src/theme/editor/import-safety';
import { zipFiles } from '../src/theme/editor/dtcg/zip';

describe('untrusted token documents', () => {
  it('rejects dangerous object keys before migrations run', () => {
    const config = defaultConfig();
    const unsafe = JSON.parse('{"__proto__":{"almaSecurityProbe":true}}');
    config.themes.stateOverrides = unsafe;
    expect(() => normalizeEditorConfig(config)).toThrow('unsafe object key');
    expect(Object.hasOwn(Object.prototype, 'almaSecurityProbe')).toBe(false);
  });
  it('rejects reserved identifiers that would become dynamic map keys', () => {
    const config = defaultConfig();
    config.colors.sources[0]!.id = '__proto__';
    expect(() => normalizeEditorConfig(config)).toThrow('unsafe token identifier');
  });
  it('bounds nesting and rejects non-finite numbers before downstream validation', () => {
    expect(() => parseTokenJson('['.repeat(129) + '0' + ']'.repeat(129))).toThrow('complexity limit');
    expect(() => parseTokenJson('{"value":1e999}')).toThrow('non-finite number');
    expect(parseTokenJson('{"value":1}')).toEqual({ value: 1 });
  });
  it.each(['../escape.json', 'folder/../escape.json', 'folder\\..\\escape.json', 'C:\\escape.json', '/escape.json', 'folder//file.json', 'file\u0000.json'])('rejects unsafe ZIP entry %j', path => {
    expect(() => zipFiles({ [path]: 'content' })).toThrow('Unsafe ZIP path');
  });
});
