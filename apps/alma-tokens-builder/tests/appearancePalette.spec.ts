import {expect,it} from 'vitest';
import {applySystemPreset,defaultConfig,STANDARD_COLOR_STEPS,type ResolvedAlias} from '../src/theme/editor/domain';
import {changeColorScale} from '../src/theme/editor/specializedEditors';
import {normalizeEditorConfig} from '../src/theme/editor/store';
import {generateTokenDocument} from '../src/theme/editor/tokenIo';
import {THEME_ARCHETYPES} from '../src/theme/editor/tokenArchitecture';
import {appearancePalette,appearancePreviewBackground,appearancePreviewOwner,appearanceStatePaths,previewPlaneBackground} from '../src/theme/editor/workbench/appearancePalette';
import {SCENE_STATES} from '../src/theme/editor/workbench/sceneResolution';
import {ownerDocumentation} from '../src/theme/editor/documentation/tokenDocumentation';

it('uses neutral 0 for the light canvas and page and neutral 25 for both views',()=>{
 const draft=defaultConfig();
 applySystemPreset(draft,'alma-default');
 const config=normalizeEditorConfig(draft);
 const backgrounds=()=>{
  const document=generateTokenDocument(config);
  return ['canvas','page','view/primary','view/secondary'].map(owner=>
   document.theme.find(token=>token.id===`theme/default/archetypes/${owner}/background`)!.light.colorRef);
 };
 expect(backgrounds()).toEqual(['neutral/0','neutral/0','neutral/25','neutral/25']);
 changeColorScale(config,STANDARD_COLOR_STEPS);
 expect(backgrounds()).toEqual(['neutral/0','neutral/0',expect.stringMatching(/^neutral\/(0|50)$/),expect.stringMatching(/^neutral\/(0|50)$/)]);
},15000);

it('uses the shell View as the default light backdrop independently of the project palette',()=>{
 expect(appearancePreviewBackground(()=>'#ffffff','light','brand')).toBe('var(--workspace-view-bg)');
});

it('previews the translucent dark page over its own canvas',()=>{
 const resolve=(path:string)=>path.endsWith('/canvas/background')?'#101010':'rgba(32, 32, 32, 0.4)';
 expect(appearancePreviewBackground(resolve,'dark')).toBe('color-mix(in srgb, #202020 40%, #101010)');
});

it('uses the default sidebar mode of the active theme over the page',()=>{
 const resolve=(path:string,mode:string)=>{
  if(path==='theme/default/archetypes/page/background')return '#101010';
  if(path==='theme/default/archetypes/sidebar/mode/default/background')return '#f5f5f5';
  if(path==='theme/brand/archetypes/sidebar/mode/default/background'&&mode==='dark')return 'rgba(32, 32, 32, 0.4)';
 };
 expect(previewPlaneBackground(resolve,'light','default','sidebar')).toBe('#f5f5f5');
 expect(previewPlaneBackground(resolve,'dark','brand','sidebar')).toBe('color-mix(in srgb, #202020 40%, #101010)');
});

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
 expect(surfaceApi.syntax).toEqual(['--alma-color-surface-<intent>-<treatment>-<prominence>-<state>-<channel>',...['solid','subtle','transparent'].map(treatment=>`--alma-effect-background-surface-treatment-${treatment}-blur`)]);
 expect(facets.Effect).toBe('"blur"');
 expect(facets.Channel).toBe('"bg" | "fg" | "border"');
 expect(facets.Intent).toContain('"neutralinverse"');
 expect(surfaceApi.sections[0]!.rows.slice(-2).map(row=>row.name)).toEqual(['Channel','Effect']);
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
  expect(docs.syntax?.every(syntax=>syntax.includes(`-${owner}`) && (syntax.startsWith("--alma-color-")||syntax===`--alma-effect-background-${owner}-blur`)),owner).toBe(true);
  expect(paths.sort(),owner).toEqual(tokens.filter(token=>token.id.startsWith(`theme/default/archetypes/${owner}/`)).map(token=>token.id).sort());
 }
 const productPath=selectedPath.replace('/default/','/brand/');
 const productVariant=appearancePalette([...tokens,{id:productPath,label:'Brand',light:'action/500',dark:'action/500'}],'models/surface','brand').find(variant=>variant.key===selected.key)!;
 expect(productVariant.states.hover?.border).toBe(productPath);
 expect(productVariant.states.hover?.background).toBe(selected.states.hover?.background);
 expect(appearancePreviewOwner({entity:'appearance',path:'theme/default/archetypes/card/intent/neutral/treatment/solid/background'})).toBe('archetypes/card');
 expect(appearancePreviewOwner({entity:'contracts',path:'theme/default/control/button'})).toBeUndefined();
},15000);
