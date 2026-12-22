import { describe, expect, it } from 'vitest';
import { defaultConfig } from '../src/theme/editor/domain';
import { normalizeEditorConfig } from '../src/theme/editor/store';
import { readImageAsset, readImageAssets } from '../src/theme/editor/imageAsset';
import { parseTokenJson, readTokenFile } from '../src/theme/editor/importSafety';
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

describe('file import limits', () => {
  const MiB = 1024 * 1024;
  const image = (size: number) => ({ size, type: 'image/png' }) as File;

  it('checks file bytes before reading JSON', async () => {
    const file = { size: 64 * MiB, text: async () => '{}' };
    await expect(readTokenFile(file as File)).resolves.toBe('{}');
    await expect(readTokenFile({ size: file.size + 1 } as File)).rejects.toThrow('64 MiB');
  });

  it('checks the entire batch before starting image I/O', async () => {
    const full = image(16 * MiB);
    await expect(readImageAssets([full, full, image(1)], 'patterns')).rejects.toThrow('32 MiB');
    await expect(readImageAssets(Array(33).fill(image(1)), 'images')).rejects.toThrow('32 images');
    await expect(readImageAsset(image(16 * MiB + 1), 'images')).rejects.toThrow('16 MiB');
    await expect(readImageAsset(new File([], 'note.txt', { type: 'text/plain' }), 'images')).rejects.toThrow('PNG');
  });
});
