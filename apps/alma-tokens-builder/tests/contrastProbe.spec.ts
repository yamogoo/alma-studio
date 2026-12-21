import {expect,it} from 'vitest';
import {defaultConfig,applySystemPreset} from '../src/theme/editor/domain';
import {generateDtcgSystemDocument} from '../src/theme/editor/dtcgExport';
import {generateTokenDocument,exportTokenDocument,importTokenDocument} from '../src/theme/editor/tokenIo';
import {readRegistry} from '../src/theme/editor/dtcg/registry';
import {prepareRegistry,resolvePackage} from '../src/theme/editor/dtcg/package';
import {resolveGraph} from '../src/theme/editor/dtcg/graph';
import {registryCss} from '../src/theme/editor/dtcg/css';
import {registryTypeScript} from '../src/theme/editor/dtcg/typescript';

it('reaches 12:1 in the resolved export for every required pair, including inherited custom themes',()=>{
 const config=defaultConfig();applySystemPreset(config,'alma-default');
 const axes=config.axes!;
 axes.appearance.brand={...axes.appearance.dark,id:'brand',label:'Brand',inherits:'dark',
  colorOverrides:{'canvas/background':'accent/700'},typographyOverrides:{baseSize:19}};
 axes.selection.appearance='brand';
 const before=structuredClone(config);
 const registry=readRegistry(config,'srgb-linked',{contrast:true});
 const options={prefix:'alma'};
 const prepared=prepareRegistry(registry,options);
 expect(registry.axes.appearance.default).toBe('brand');
 const css=registryCss(registry,options);
 expect(registryTypeScript(registry,options)).toContain('"brand-contrast"');
 for(const [id,source] of Object.entries(axes.appearance)){
  const appearance=id+'-contrast';
  expect(css).toContain(`[data-theme="${appearance}"]`);
  const context=registry.appearanceContexts![appearance];
  expect(context).toMatchObject({sourceAppearance:id,colorMode:source.colorMode,minimumContrast:12,checks:{fail:0,unchecked:0}});
  const resolved=resolveGraph(resolvePackage(prepared,{appearance}));
  const color=(path:string)=>{
   const value=resolved.get(prepared.names.byId.get(path)!)!.$value as {components:number[];alpha:number};
   if(value.alpha!==1)throw new Error(`Unexpected alpha for ${path}`);
   const [r,g,b]=value.components.map(channel=>channel<=.04045?channel/12.92:((channel+.055)/1.055)**2.4);
   return .2126*r+.7152*g+.0722*b;
  };
  const {contrast}=generateTokenDocument({...config,axes:{...axes,selection:{...axes.selection,appearance:id}}});
  const active=contrast.filter(pair=>pair.mode===source.colorMode&&pair.status!=='exempt');
  expect(context.checks.pass).toBe(active.length);
  expect(active.length).toBeGreaterThan(0);
  for(const pair of active){
   const a=color(pair.foreground),b=color(pair.background);
   expect((Math.max(a,b)+.05)/(Math.min(a,b)+.05),appearance+' '+pair.id).toBeGreaterThanOrEqual(12);
  }
 }
 const canvas=registry.tokens.find(t=>t.metadata.id==='theme/default/archetypes/canvas/background')!.variants!.appearance;
 expect(canvas['brand-contrast']).not.toEqual(canvas['dark-contrast']);
 for(const token of registry.tokens.filter(t=>t.metadata.category==='typography'&&t.variants?.appearance)){
  expect(token.variants!.appearance['brand-contrast']).toEqual(token.variants!.appearance.brand);
 }
 expect(config).toEqual(before);
},90000);

it('keeps generated variants outside the editable graph and preserves the source on import',()=>{
 const config=defaultConfig();applySystemPreset(config,'alma-default');
 const raw=exportTokenDocument(config,{contrast:true});
 const {appearanceVariants,config:exported}=JSON.parse(raw);
 expect(appearanceVariants['light-contrast'].context.minimumContrast).toBe(12);
 expect(exported.axes.appearance).toEqual(config.axes!.appearance);
 expect(importTokenDocument(raw).axes!.appearance).toEqual(config.axes!.appearance);
 const system=generateDtcgSystemDocument(config,{contrast:true});
 expect(Object.keys(system.modifiers.appearance.contexts)).toEqual(Object.keys(appearanceVariants));
 expect(system.modifiers.appearance.default).toBe('light');
},60000);

it('blocks conflicting required pairs instead of exporting a misleading contrast variant',()=>{
 const config=defaultConfig();applySystemPreset(config,'alma-default');
 config.themes.contrast={pairs:[{id:'contradiction',foreground:'canvas/background',background:'canvas/background',kind:'text'}],backdrops:{}};
 expect(()=>readRegistry(config,'oklch',{contrast:true})).toThrow(/Conflicting contrast pairs/);
},30000);
