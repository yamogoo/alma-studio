import {expect,it} from 'vitest';
import {applySystemPreset,defaultConfig} from '../src/theme/editor/domain';
import {normalizeEditorConfig} from '../src/theme/editor/store';
import {generateTokenDocument,exportTokenDocument} from '../src/theme/editor/tokenIo';
import {generateDtcgSystemDocument} from '../src/theme/editor/dtcgExport';

it('migrates the retired contrast appearances and exports the source themes',()=>{
 const draft=defaultConfig();applySystemPreset(draft,'alma-default');
 expect(Object.keys(draft.axes!.appearance)).toEqual(['light','dark','alma-frost-light','alma-frost-dark']);
 const axes=draft.axes!;
 axes.appearance.light.typographyOverrides={baseSize:17};
 for(const mode of ['light','dark'] as const){
  const id=`${mode}-contrast`;
  axes.appearance[id]={id,label:`${mode} contrast`,colorMode:mode,colorOverrides:{}};
 }
 axes.selection.appearance='dark-contrast';
 axes.presets.push({id:'saved',label:'Saved',selection:{...axes.selection,appearance:'light-contrast'}});
 draft.themes.strictContrast='AAA';
 const before=structuredClone(draft);
 const config=normalizeEditorConfig(draft);
 expect(Object.keys(config.axes!.appearance)).toEqual(['light','dark','alma-frost-light','alma-frost-dark']);
 expect(config.axes!.selection.appearance).toBe('dark');
 expect(config.axes!.presets.find(preset=>preset.id==='saved')?.selection.appearance).toBe('light');
 expect(config.axes!.appearance.light.typographyOverrides).toEqual({baseSize:17});
 expect(config.themes.strictContrast).toBe('AAA');
 expect(draft).toEqual(before);

 // Exporters must also accept a pre-migration configuration directly.
 const document=generateTokenDocument(draft);
 expect(document.appearanceContext).toMatchObject({id:'dark',contrastLevel:'AAA'});
 expect(document.contrast.some(pair=>pair.mode==='light'&&pair.kind==='text'&&pair.minimum===7)).toBe(true);
 expect(document.contrast.some(pair=>pair.mode==='dark'&&pair.kind==='text'&&pair.minimum===7)).toBe(true);
 const exported=JSON.parse(exportTokenDocument(draft));
 expect(Object.keys(exported.appearanceVariants)).toEqual(['light','dark','alma-frost-light','alma-frost-dark']);
 expect(Object.keys(exported.config.axes.appearance)).toEqual(['light','dark','alma-frost-light','alma-frost-dark']);
 const dtcg=generateDtcgSystemDocument(draft);
 expect(Object.keys(dtcg.modifiers.appearance.contexts)).toEqual(['light','dark','alma-frost-light','alma-frost-dark']);
 expect(dtcg.modifiers.appearance.default).toBe('dark');
 expect(draft).toEqual(before);
},60000);

it('preserves an authored appearance and its selection when removing the old generated variants',()=>{
 const draft=normalizeEditorConfig(defaultConfig());
 const axes=draft.axes!;
 const custom={...axes.appearance.dark,id:'brand-dark',label:'Brand Dark',typographyOverrides:{baseSize:18}};
 axes.appearance['brand-dark']=custom;
 axes.appearance['dark-contrast']={...custom,id:'dark-contrast'};
 axes.selection.appearance='brand-dark';
 const config=normalizeEditorConfig(draft);
 expect(config.axes!.appearance['brand-dark']).toEqual(custom);
 expect(config.axes!.selection.appearance).toBe('brand-dark');
 expect(Object.keys(config.axes!.appearance)).toEqual(['light','dark','alma-frost-light','alma-frost-dark','brand-dark']);
});
