import {expect,it} from 'vitest';
import {defaultConfig,type ResolvedAlias} from '../src/theme/editor/domain';
import {normalizeEditorConfig} from '../src/theme/editor/store';
import {generateTokenDocument} from '../src/theme/editor/token-io';
import {THEME_ARCHETYPES} from '../src/theme/editor/token-architecture';
import {appearancePalette,appearancePreviewOwner,appearanceStatePaths} from '../src/theme/editor/workbench/appearance-palette';
import {SCENE_STATES} from '../src/theme/editor/workbench/scene-resolution';
import {ownerDocumentation} from '../src/theme/editor/documentation/tokenDocumentation';

it('groups every declared appearance role into real preview variants with the full Surface state inventory',()=>{
 const config=normalizeEditorConfig(defaultConfig());
 config.components.enabled=[];
 const document=generateTokenDocument(config);
 const tokens:ResolvedAlias[]=document.theme.map(token=>({id:token.id,label:token.id,light:token.light.colorRef,dark:token.dark.colorRef}));
 const variants=appearancePalette(tokens,'models/surface','default');
 expect(variants.length).toBe(72);
 for(const variant of variants){
  expect(Object.keys(variant.states).sort()).toEqual([...SCENE_STATES].sort());
  for(const state of SCENE_STATES){
   expect(Object.keys(appearanceStatePaths(variant,state)).sort()).toEqual(['background','border','foreground']);
  }
 }
 const surfaceApi=ownerDocumentation('theme/default/models/surface',tokens.map(token=>token.id),'appearance');
 const facets=Object.fromEntries(surfaceApi.sections[0]!.rows.map(row=>[row.name,row.type]));
 expect(facets.Treatment).toBe('"solid" | "subtle" | "transparent"');
 expect(facets.Prominence).toBe('"low" | "medium" | "high"');
 expect(facets.State).toBe(SCENE_STATES.map(state=>JSON.stringify(state)).join(' | '));
 expect(surfaceApi.syntax).toEqual(['--alma-color-surface-<intent>-<treatment>-<prominence>-<state>-<channel>']);
 expect(facets.Channel).toBe('"bg" | "fg" | "border"');
 expect(facets.Intent).toContain('"neutralinverse"');
 expect(surfaceApi.sections[0]!.rows.at(-1)?.name).toBe('Channel');
 const selected=variants.find(variant=>variant.intent==='action'&&variant.treatment==='solid'&&variant.prominence==='low')!;
 const selectedPath=selected.states.hover!.border!;
 expect(appearancePreviewOwner({entity:'appearance',path:selectedPath})).toBe('models/surface');
 for(const owner of THEME_ARCHETYPES){
  const rows=appearancePalette(tokens,`archetypes/${owner}`,'default');
  const paths=rows.flatMap(variant=>Object.values(variant.states).flatMap(channels=>Object.values(channels)));
  expect(paths.length,owner).toBeGreaterThan(0);
  const docs=ownerDocumentation(`theme/default/archetypes/${owner}`,paths,'appearance');
  expect(docs.description,owner).toBeTruthy();
  expect(docs.sections.flatMap(section=>section.rows).length,owner).toBeGreaterThan(0);
  expect(docs.syntax?.every(syntax=>syntax.includes(`-${owner}`) && syntax.startsWith("--alma-color-")),owner).toBe(true);
  expect(paths.sort(),owner).toEqual(tokens.filter(token=>token.id.startsWith(`theme/default/archetypes/${owner}/`)).map(token=>token.id).sort());
 }
 const productPath=selectedPath.replace('/default/','/brand/');
 const productVariant=appearancePalette([...tokens,{id:productPath,label:'Brand',light:'action/500',dark:'action/500'}],'models/surface','brand').find(variant=>variant.key===selected.key)!;
 expect(productVariant.states.hover?.border).toBe(productPath);
 expect(productVariant.states.hover?.background).toBe(selected.states.hover?.background);
 expect(appearancePreviewOwner({entity:'appearance',path:'theme/default/archetypes/card/intent/neutral/treatment/solid/background'})).toBe('archetypes/card');
 expect(appearancePreviewOwner({entity:'contracts',path:'theme/default/control/button'})).toBeUndefined();
},15000);
