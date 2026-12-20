import {expect,it} from 'vitest';
import {applySystemPreset,defaultConfig} from '../src/theme/editor/domain';
import {normalizeEditorConfig} from '../src/theme/editor/store';
import {generateTokenDocument,exportTokenStylesheet,exportTokenDocument} from '../src/theme/editor/token-io';
import {SURFACE_MODEL_ROOT} from '../src/theme/semantic-path';

it('generates inherited Light Contrast and Dark Contrast contexts with AAA checks and leaves source authoring intact',()=>{
 const draft=defaultConfig();applySystemPreset(draft,'alma-default');
 // Simulate an existing project created before the two contrast contexts existed.
 delete draft.axes!.appearance['light-contrast'];delete draft.axes!.appearance['dark-contrast'];
 draft.axes!.appearance.light.typographyOverrides={baseSize:17};
 const config=normalizeEditorConfig(draft);
 expect(Object.keys(config.axes!.appearance)).toEqual(expect.arrayContaining(['light','dark','light-contrast','dark-contrast']));
 const surface=`${SURFACE_MODEL_ROOT}/intent/danger/treatment/solid/prominence/low/state/default`;
 config.themes.stateOverrides??={};
 config.themes.stateOverrides[`${surface}/background`]={light:'danger/500',dark:'danger/500',lightOrigin:'user',darkOrigin:'user'};
 config.themes.stateOverrides[`${surface}/foreground`]={light:'danger/200',dark:'danger/200',lightOrigin:'user',darkOrigin:'user'};
 const before=structuredClone(config);
 const document=(appearance:string)=>generateTokenDocument({...config,axes:{...config.axes!,selection:{...config.axes!.selection,appearance}}});
 for(const mode of ['light','dark']as const){
  const base=document(mode),derived=document(`${mode}-contrast`);
  expect(derived.appearanceContext).toMatchObject({id:`${mode}-contrast`,derivedFrom:mode,contrastLevel:'AAA',checks:{fail:0,unchecked:0}});
  expect(derived.contrast.every(pair=>pair.mode===mode&&(pair.kind!=='text'||pair.minimum===7))).toBe(true);
  expect(derived.contrast.filter(pair=>pair.foreground==='theme/default/archetypes/accessibility/focusRing/border').length).toBeGreaterThan(0);
  expect(derived.theme.find(token=>token.id===`${surface}/foreground`)?.[mode].colorRef).not.toBe(base.theme.find(token=>token.id===`${surface}/foreground`)?.[mode].colorRef);
  expect(derived.theme.map(token=>token.id)).toEqual(base.theme.map(token=>token.id));
  expect(derived.typography).toEqual(base.typography);
  expect(derived.theme.map(token=>token[mode==='light'?'dark':'light'])).toEqual(base.theme.map(token=>token[mode==='light'?'dark':'light']));
 }
 expect(config).toEqual(before);
 const css=exportTokenStylesheet(config,'light');
 expect(exportTokenStylesheet(config,'light-contrast')).not.toBe(css);
 expect(css).toContain('--alma-color-page-bg:');
 expect(css).toContain('--alma-sizing-archetype-control-md-height:');
 expect(css).not.toContain('-archetypes-');
 expect(document('light').theme.some(token=>token.id==='theme/default/archetypes/page/background')).toBe(true);
 const exported=JSON.parse(exportTokenDocument(config));
 expect(Object.keys(exported.appearanceVariants)).toEqual(expect.arrayContaining(['light','dark','light-contrast','dark-contrast']));
 expect(exported.appearanceVariants['dark-contrast'].context.contrastLevel).toBe('AAA');
},60000);
