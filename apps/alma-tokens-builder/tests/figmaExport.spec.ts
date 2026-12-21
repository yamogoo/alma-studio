import {expect,it} from 'vitest';
import {applySystemPreset,colorPrimitiveName,defaultConfig} from '../src/theme/editor/domain';
import {normalizeEditorConfig} from '../src/theme/editor/store';
import {prepareFigmaRegistry,prepareFigmaVariables} from '../src/theme/editor/dtcg/figma';
import {flatten} from '../src/theme/editor/dtcg/graph';
import {readRegistry} from '../src/theme/editor/dtcg/registry';
import {SURFACE_MODEL_ROOT} from '../src/theme/semanticPath';
import {COMPONENT_RECIPES_FILE} from '../src/theme/editor/dtcg/recipes';
import {RECIPES} from '../src/theme/editor/tokenArchitecture';
import {zipFiles} from '../src/theme/editor/dtcg/zip';

it('exports the full generated registry as native Figma variables with mode-stable identities and references',()=>{
 const draft=defaultConfig();
 applySystemPreset(draft,'alma-default');
 const config=normalizeEditorConfig(draft);
 const result=prepareFigmaVariables(config);
 const manifest=JSON.parse(result.files['manifest.json']);
 const registry=readRegistry(config,'srgb');
 expect(result.tokenCount).toBe(registry.tokens.length);
 const selected=prepareFigmaRegistry(registry,{prefix:'alma',excludedFacets:{layer:['component'],intent:['info'],state:['disabled'],semanticRole:['subhead'],recipe:['Button']}});
 const selectedManifest=JSON.parse(selected.files['manifest.json']);
 expect(selected.tokenCount).toBeLessThan(result.tokenCount);
 expect(selectedManifest.componentRecipes).toBeUndefined();
 expect(selectedManifest.variables['subhead-sm/font-size']).toBeUndefined();
 for(const collection of selected.collections)for(const mode of collection.modes){
  for(const token of flatten(JSON.parse(selected.files[mode.file])).values()){
   const composition=token.$extensions?.['org.alma.colorComposition'] as {colorRef:string;opacityRef:string}|undefined;
   if(composition){
    if(!composition.colorRef.startsWith('#'))expect(selectedManifest.variables[composition.colorRef]).toBeDefined();
    expect(selectedManifest.variables[composition.opacityRef]).toBeDefined();
   }
  }
 }

 expect(Object.keys(manifest.variables).sort()).toEqual(registry.tokens.map(token=>token.metadata.id).sort());
 expect(manifest.variables['subhead-sm/letter-spacing']).toBe('Typography/subhead-sm/letter-spacing');
 expect(Object.keys(manifest.variables).some(id=>id.startsWith('subhead-lg/')||id.startsWith('subhead-md/'))).toBe(false);
 for(const source of config.colors.sources){
  const family=colorPrimitiveName(source.name);
  for(const step of config.colors.steps)expect(manifest.variables[`colors/primitive/${family}/${step}`]).toBeDefined();
 }

 const collections=new Map(result.collections.map(collection=>[collection.name,collection]));
 expect(collections.get('Theme')!.modes.map(mode=>mode.id)).toEqual(expect.arrayContaining(['light','dark']));
 expect(collections.get('Theme')!.modes).toHaveLength(4);
 expect(collections.get('Geometry')!.modes.map(mode=>mode.id).sort()).toEqual(Object.keys(config.axes!.density).sort());
 expect(collections.get('Platform')!.modes.map(mode=>mode.id).sort()).toEqual(Object.keys(config.axes!.platform).sort());
 const documents=new Map(result.collections.map(collection=>[collection.name,new Map(collection.modes.map(mode=>[mode.id,flatten(JSON.parse(result.files[mode.file]))]))]));
 const variables=new Map(Object.entries(manifest.variables).map(([id,name])=>[name,id]));
 let aliases=0,compositions=0;
 for(const collection of result.collections){
  const byMode=documents.get(collection.name)!;
  const first=[...byMode.values()][0]!;
  expect(first.size).toBe(collection.variableCount);
  for(const mode of collection.modes){
   const doc=JSON.parse(result.files[mode.file]);
   expect(doc.$extensions['com.figma.modeName']).toBe(mode.name);
   const tokens=byMode.get(mode.id)!;
   expect([...tokens.keys()]).toEqual([...first.keys()]);
   for(const [path,token] of tokens){
    expect(token.$type).toBe(first.get(path)!.$type);
    expect(['color','number','dimension','duration','fontFamily']).toContain(token.$type);
    const ext=token.$extensions!;
    expect((ext['org.alma'] as {id:string}).id).toBe(variables.get(`${collection.name}/${path.replaceAll('.','/')}`));
    const cross=ext['com.figma.aliasData'] as {targetVariableSetName:string;targetVariableName:string}|undefined;
    if(cross){
     const target=[...documents.get(cross.targetVariableSetName)!.values()][0]!.get(cross.targetVariableName.replaceAll('/','.'));
     expect(target?.$type).toBe(token.$type);
     expect(collection.dependencies).toContain(cross.targetVariableSetName);
     aliases++;
    }
    if(typeof token.$value==='string'&&token.$value.startsWith('{')){
     expect(tokens.get(token.$value.slice(1,-1))?.$type).toBe(token.$type);
     aliases++;
    }else if(token.$type==='color'){
     expect(token.$value).toMatchObject({colorSpace:'srgb',hex:expect.stringMatching(/^#[0-9A-F]{6}$/)});
     const color=token.$value as {components:number[];alpha:number};
     expect([...color.components,color.alpha].every(value=>Number.isFinite(value)&&value>=0&&value<=1)).toBe(true);
    }
    if(ext['org.alma.colorComposition'])compositions++;
   }
  }
 }
 expect(aliases).toBe(result.aliasBindings);
 expect(compositions).toBe(result.composedColorValues);
 expect(aliases).toBeGreaterThan(0);
 const getToken=(id:string,mode:string)=>{
  const [collection,...path]=manifest.variables[id].split('/');
  return documents.get(collection)!.get(mode)!.get(path.join('.'))!;
 };
 for(const source of config.colors.sources){
  const palette=colorPrimitiveName(source.name);
  const role=colorPrimitiveName(source.role);
  for(const [step,hex] of [[0,'#FFFFFF'],[1000,'#000000']] as const){
   expect(getToken(`colors/primitive/${palette}/${step}`,'default').$value).toMatchObject({hex});
   expect(manifest.variables[`colors/roles/${role}/${step}`]).toBeDefined();
  }
 }
 for(const mode of ['light','dark']){
  const id=`${SURFACE_MODEL_ROOT}/intent/action/treatment/transparent/prominence/low/state/default/background`;
  const background=getToken(id,mode);
  expect(background.$value).toMatchObject({alpha:.08});
  expect(background.$extensions!['org.alma.colorComposition']).toMatchObject({opacityRef:expect.any(String)});
  const border=getToken(id.replace(/background$/,'border'),mode);
  expect(border.$extensions!['com.figma.aliasData']).toBeDefined();
  expect(border.$value).toMatchObject({alpha:1});
 }
 const opacity=getToken('opacity/100','default');
 expect(opacity.$value).toBe(100);
 const recipe=JSON.parse(result.files[COMPONENT_RECIPES_FILE]);
 expect(recipe.recipes).toHaveLength(RECIPES.length);
 for(const [id,name] of Object.entries(recipe.publicNames))expect(name).toBe(manifest.variables[id]);
 expect(zipFiles(result.files).length).toBeGreaterThan(0);
},120000);
