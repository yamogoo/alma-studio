import {describe,expect,it} from 'vitest';
import {defaultConfig} from '../src/theme/editor/domain';
import {normalizeEditorConfig} from '../src/theme/editor/store';
describe('editable project configuration',()=>{
 it('keeps authored primitive overrides while normalizing a stored project',()=>{const config=defaultConfig();config.foundations.values={'radius/2':13};const before=structuredClone(config),restored=normalizeEditorConfig(config);expect(restored.foundations.values?.['radius/2']).toBe(13);expect(config).toEqual(before);});
 it('rejects newer projects before changing their contents',()=>{const config=defaultConfig();config.schemaVersion=999;const before=structuredClone(config);expect(()=>normalizeEditorConfig(config)).toThrow('newer');expect(config).toEqual(before);});
 it('migrates legacy AA flags and preserves an explicitly selected AAA mode',()=>{
  const legacy=defaultConfig();legacy.schemaVersion=45;delete legacy.themes.strictContrast;legacy.themes.enforceWcagAA=true;
  const restored=normalizeEditorConfig(legacy);
  expect(restored.schemaVersion).toBe(46);
  expect(restored.themes.strictContrast).toBe('AA');
  expect(restored.themes.enforceWcagAA).toBeUndefined();
  expect(legacy.themes.enforceWcagAA).toBe(true);
  restored.themes.strictContrast='AAA';
  expect(normalizeEditorConfig(restored).themes.strictContrast).toBe('AAA');
  legacy.themes.enforceWcagAA=false;
  expect(normalizeEditorConfig(legacy).themes.strictContrast).toBe('off');
 });
});
