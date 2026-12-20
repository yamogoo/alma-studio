import {expect,it} from 'vitest';
import {defaultConfig} from '../src/theme/editor/domain';
import {normalizeEditorConfig} from '../src/theme/editor/store';
import {CONCRETE_COMPONENTS,RECIPES} from '../src/theme/editor/token-architecture';
import {generateTokenDocument,exportComponentRecipes} from '../src/theme/editor/token-io';
import {readRegistry} from '../src/theme/editor/dtcg/registry';
import {prepareRegistry,resolvePackage,buildPackage,buildDiff} from '../src/theme/editor/dtcg/package';
import {COMPONENT_RECIPES_EXTENSION,COMPONENT_RECIPES_FILE} from '../src/theme/editor/dtcg/recipes';
import {flatten} from '../src/theme/editor/dtcg/graph';
import {validateDocument} from '../src/theme/editor/dtcg/validator';
import {sha256} from '../src/theme/editor/dtcg/zip';

it('exports declared component recipes with real token references, including recipes without materialized aliases',async()=>{
 const config=normalizeEditorConfig(defaultConfig());
 const graph=generateTokenDocument(config);
 expect(graph.componentRecipes.map(recipe=>recipe.id)).toEqual(RECIPES.map(recipe=>recipe.id));
 expect(graph.componentRecipes.flatMap(recipe=>recipe.contract?[recipe.contract.id]:[])).toEqual(CONCRETE_COMPONENTS.map(component=>component.id));
 const graphIds=new Set([...graph.components.map(token=>token.id),...graph.theme.map(token=>token.id),...graph.themeGeometry.map(token=>token.id),...graph.typography.map(token=>`typography/${token.id}`)]);
 for(const recipe of graph.componentRecipes){
  for(const id of Object.values(recipe.tokenRefs).flat())expect(graphIds.has(id),id).toBe(true);
  for(const binding of recipe.contract?.appearanceBindings??[])expect(recipe.tokenRefs.appearance).toContain(binding.source);
 }
 expect(graph.componentRecipes.find(recipe=>recipe.id==='Button')?.tokenRefs.materialized.length).toBeGreaterThan(0);
 const menu=graph.componentRecipes.find(recipe=>recipe.id==='Menu')!;
 expect(menu.contract?.enabled).toBe(false);
 expect(menu.tokenRefs.materialized).toEqual([]);
 expect(menu.tokenRefs.appearance.length).toBeGreaterThan(0);
 const downloaded=JSON.parse(exportComponentRecipes(config));
 expect(downloaded.recipes).toEqual(JSON.parse(JSON.stringify(graph.componentRecipes)));

 const registry=readRegistry(config);
 expect(registry.axes.appearance.contexts).toEqual(expect.arrayContaining(['light','dark','light-contrast','dark-contrast']));
 expect(registry.appearanceContexts?.['light-contrast']).toMatchObject({contrastLevel:'AAA',derivedFrom:'light',checks:{fail:0,unchecked:0}});
 expect(registry.appearanceContexts?.['dark-contrast']).toMatchObject({contrastLevel:'AAA',derivedFrom:'dark',checks:{fail:0,unchecked:0}});
 const options={prefix:'alma',layers:['component'] as const};
 const exportOptions={...options,layers:[...options.layers]};
 const prepared=prepareRegistry(registry,exportOptions);
 const recipes=prepared.componentRecipes!;
 expect(recipes.recipes.length).toBe(RECIPES.length);
 const doc=resolvePackage(prepared);
 const resolved=resolvePackage(prepared,{},'resolve');
 for(const appearance of ['light-contrast','dark-contrast']){
  const contrast=resolvePackage(prepared,{appearance},'resolve');
  expect(contrast.$extensions).toMatchObject({'org.alma.appearance':{id:appearance,contrastLevel:'AAA'}});
  expect(validateDocument(contrast)).toEqual([]);
 }
 expect(doc.$extensions).toMatchObject({[COMPONENT_RECIPES_EXTENSION]:recipes});
 expect(resolved.$extensions).toMatchObject({[COMPONENT_RECIPES_EXTENSION]:recipes});
 expect(validateDocument(resolved)).toEqual([]);
 const publicNames=new Set(flatten(doc).keys());
 for(const recipe of recipes.recipes)for(const id of Object.values(recipe.tokenRefs).flat())expect(publicNames.has(recipes.publicNames![id]),id).toBe(true);
 expect(recipes.recipes.find(recipe=>recipe.id==='Button')?.tokenRefs.typography.length).toBeGreaterThan(0);
 const { $extensions:_, ...baseline}=doc;
 expect((await buildDiff(doc,baseline)).metadata.componentRecipes).toEqual(recipes);

 // Exercise the complete archive pipeline with a smaller self-contained geometry inventory.
 const geometryRegistry={...registry,tokens:registry.tokens.filter(token=>token.metadata.family==='foundation'||token.metadata.archetype==='control'&&token.metadata.category==='sizing')};
 const packageResult=await buildPackage(prepareRegistry(geometryRegistry,exportOptions),exportOptions);
 const file=packageResult.files[COMPONENT_RECIPES_FILE];
 expect(JSON.parse(file).recipes.length).toBe(RECIPES.length);
 expect(packageResult.manifest.componentRecipes).toMatchObject({file:COMPONENT_RECIPES_FILE,count:RECIPES.length});
 expect(packageResult.manifest.checksums[COMPONENT_RECIPES_FILE]).toBe(await sha256(file));
 expect(new TextDecoder().decode(packageResult.zip)).toContain(`alma-dtcg/${COMPONENT_RECIPES_FILE}`);
},60000);
