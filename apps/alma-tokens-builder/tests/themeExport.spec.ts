import {expect,it} from 'vitest';
import {applySystemPreset,defaultConfig} from '../src/theme/editor/domain';
import {exportTokenDocument,importTokenDocument,exportAppearances} from '../src/theme/editor/tokenIo';
import {readRegistry} from '../src/theme/editor/dtcg/registry';
import {prepareSelectedExport} from '../src/theme/editor/exportWorkspace';
import {prepareRegistry,resolvePackage} from '../src/theme/editor/dtcg/package';

const config=defaultConfig();
applySystemPreset(config,'alma-default');
const frost=['alma-frost-light','alma-frost-dark'];

it('exports just Frost while keeping inherited values and the editable project',()=>{
 const draft=structuredClone(config);
 draft.axes!.selection.appearance='dark';
 draft.axes!.appearance.dark.typographyOverrides={baseSize:17};
 const before=structuredClone(draft);
 const registry=readRegistry(draft,'oklch',{appearanceIds:frost});
 expect(registry.axes.appearance).toEqual({default:'alma-frost-dark',contexts:[...frost].sort()});
 expect(Object.keys(registry.appearanceContexts!).sort()).toEqual([...frost].sort());
 expect(registry.tokens.every(token=>Object.keys(token.variants?.appearance??{}).every(id=>frost.includes(id)))).toBe(true);
 const model=prepareRegistry(registry,{prefix:'alma'});
 expect(resolvePackage(model).$extensions).toMatchObject({'org.alma.appearance':{id:'alma-frost-dark'}});
 const css=prepareSelectedExport(registry,'css','dark','default','alma',{});
 expect(css).toContain('[data-theme="alma-frost-light"]');
 expect(css).not.toMatch(/data-theme="(light|dark)"/);
 const raw=exportTokenDocument(draft,{appearanceIds:frost});
 const graph=JSON.parse(raw);
 expect(Object.keys(graph.appearanceVariants)).toEqual(frost);
 expect(graph.appearanceContext.id).toBe('alma-frost-dark');
 const restored=importTokenDocument(raw);
 expect(restored.axes!.selection.appearance).toBe('dark');
 expect(restored.axes!.appearance.dark.typographyOverrides).toEqual({baseSize:17});
 expect(draft).toEqual(before);
},60000);

it('generates contrast only for the checked theme and rejects an empty or stale selection',()=>{
 const registry=readRegistry(config,'srgb-linked',{appearanceIds:['light','dark'],contrast:true});
 expect(registry.axes.appearance.contexts).toEqual(['dark','dark-contrast','light','light-contrast']);
 expect(()=>exportAppearances(config,{appearanceIds:[]})).toThrow('Select at least one');
 expect(()=>exportAppearances(config,{appearanceIds:['unknown']})).toThrow('Select at least one');
},60000);
