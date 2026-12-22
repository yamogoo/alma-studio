import {describe,expect,it} from 'vitest';
import tsCompiler from 'typescript';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {applySystemPreset,defaultConfig,generateColors,generateColorRoles,type ResolvedAlias} from '../src/theme/editor/domain';
import {readRegistry} from '../src/theme/editor/dtcg/registry';
import {prepareRegistry,resolvePackage,verifyContexts,selectTokens,buildDiff} from '../src/theme/editor/dtcg/package';
import {flatten,resolveGraph} from '../src/theme/editor/dtcg/graph';
import {cssName,registryCss,colorScalesCss} from '../src/theme/editor/dtcg/css';
import {exportFacetGroups,requestedToken} from '../src/theme/editor/dtcg/facets';
import {prepareSelectedExport} from '../src/theme/editor/exportWorkspace';
import type {ExportOptions} from '../src/theme/editor/dtcg/types';
import {registryTypeScript} from '../src/theme/editor/dtcg/typescript';
import {publicName} from '../src/theme/editor/dtcg/naming';
import {isAlias,isObject,type Registry,type SourceToken} from '../src/theme/editor/dtcg/types';
import {generateTokenDocument} from '../src/theme/editor/tokenIo';
import {contrastReport} from '../src/theme/editor/contrast';
import {concreteAppearanceSlots} from '../src/theme/editor/tokenArchitecture';
import {appearanceReference,canonicalSemanticPath} from '../src/theme/semanticPath';

const options={prefix:'alma'};
const config=defaultConfig();
applySystemPreset(config,'alma-default');
const unique=(values:string[])=>[...new Set(values)].sort();
function dependencies(value:unknown):string[]{
 if(isAlias(value))return [value.alias];
 if(Array.isArray(value))return value.flatMap(dependencies);
 return isObject(value)?Object.values(value).flatMap(dependencies):[];
}

describe('public runtime export',()=>{
 it('binds Input appearance slots to the corresponding Low Surface states',()=>{
  const draft=structuredClone(config);
  draft.components.enabled=['input'];
  draft.components.materialization={...draft.components.materialization,input:'slots'};
  const document=generateTokenDocument(draft);
  for(const binding of concreteAppearanceSlots('input')){
   const source=appearanceReference(binding.source);
   expect(source).toContain('/prominence/low/');
   const id=canonicalSemanticPath(`theme/default/control/input/${binding.slot}`);
   const token=document.theme.find(value=>value.id===id);
   expect(token?.light.colorRef).toBe(source);
   expect(token?.dark.colorRef).toBe(source);
  }
 },30000);
 it('shares DTCG identities and values across the resolved graph',()=>{
  const registry=readRegistry(config),prepared=prepareRegistry(registry,options);
  const css=registryCss(registry,options),custom=registryCss(registry,{prefix:'example-ds'});
  const colors=generateColors(config.colors);
  const preview=colorScalesCss(colors,generateColorRoles(config.colors,colors));
  const previewDeclarations=preview.split('\n').filter(line=>line.trimStart().startsWith('--alma-color-'));
  expect(previewDeclarations.length).toBe(registry.tokens.filter(token=>['palette','role'].includes(token.metadata.family)).length);
  for(const declaration of previewDeclarations)expect(css).toContain(declaration.trim());

  const names=new Set([...css.matchAll(/(--[\w-]+):/g)].map(m=>m[1]).filter(name=>!name.startsWith('--alma-effect-background-')||!name.endsWith('-filter')));
  expect(names.size).toBe(prepared.tokens.filter(t=>t.metadata.layer!=='component').length);
  expect(names).toEqual(new Set(prepared.tokens.filter(t=>t.metadata.layer!=='component').map(t=>cssName(prepared.names.byId.get(t.metadata.id)!))));
  expect(css).toContain('--alma-color-surface-accent-solid-high-default-bg:');
  expect(css).toContain('--alma-color-palette-blue-500: oklch(');
  expect(css).toContain('--alma-color-palette-gray-0: oklch(');
  expect(css).toContain('--alma-color-palette-gray-100: oklch(');
  expect(css).toContain('oklch(from var(--alma-color-');
  expect(css).not.toMatch(/--alma-color-[\w-]+: (?:#[\da-f]{6}|color\(srgb)/i);
  expect(css).toContain('--alma-color-role-accent-500:');
  expect(css).toContain('--alma-sizing-archetype-card-md-radius:');
  expect(css).toContain('--alma-sizing-size-4:');
  expect(css).toContain('--alma-typography-base-size:');
  expect(css).not.toContain('--alma-typography-subhead-lg-');
  expect(css).not.toContain('--alma-typography-subhead-md-');
  expect(css).toContain('--alma-typography-subhead-sm-fontsize: 11px;');
  expect(css).toContain('--alma-typography-subhead-sm-lineheight: 16px;');
  expect(css).toContain('--alma-typography-subhead-sm-letterspacing: 2.36px;');
  expect(css).toContain('--alma-opacity-alpha-4:');
  expect(css).toContain('--alma-opacity-surface-transparent-hover-root: var(--alma-opacity-alpha-100);');
  expect(custom).toContain('--example-ds-opacity-surface-solid-disabled-root: var(--example-ds-opacity-alpha-100);');
  expect(css).not.toMatch(/--alma-(?:colors-|foundations-|theme-default-|component-default-)/);
  expect(custom).not.toContain('--alma-');
  expect(css).toContain('[data-theme="dark"]');
  expect(css).not.toMatch(/(?:light|dark)-contrast/);
  expect(css).toBe(registryCss(registry,options));
  const ts=registryTypeScript(registry,options);
  expect(ts).toContain('"alma.color.surface.accent.solid.high.default.bg": "--alma-color-surface-accent-solid-high-default-bg"');
  expect(ts).toContain('export type TokenName = (typeof tokenNames)[TokenPath]');
  expect(ts).toBe(registryTypeScript(registry,options));
  expect(ts).toContain('export const componentRecipes');
  expect(ts).toContain('"colorSpace": "oklch"');
  expect(ts).not.toContain('"colorSpace": "srgb"');
  const resolvedPalette=resolveGraph(resolvePackage(prepared)).get('alma.color.palette.blue.500');
  expect(resolvedPalette?.$value).toMatchObject({colorSpace:'oklch',alpha:1});
  expect(tsCompiler.transpileModule(ts,{compilerOptions:{target:tsCompiler.ScriptTarget.ES2022,module:tsCompiler.ModuleKind.ESNext},reportDiagnostics:true}).diagnostics).toEqual([]);
  const reportDirectory=process.env.ALMA_AUDIT_DIR;
  if(reportDirectory){
   mkdirSync(reportDirectory,{recursive:true});
   const verification=verifyContexts(prepared);
   const ids=new Map(registry.tokens.map(token=>[token.metadata.id,token]));
   const graph=registry.tokens.map(token=>{
    const direct=(t:SourceToken)=>unique([t.value,...Object.values(t.variants??{}).flatMap(axis=>Object.values(axis))].flatMap(dependencies));
    const transitive=new Set<string>();
    const visit=(id:string)=>{if(transitive.has(id))return;transitive.add(id);const target=ids.get(id);if(target)for(const dep of direct(target))visit(dep);};
    for(const id of direct(token))visit(id);
    const recipes=(registry.componentRecipes??[]).filter(r=>Object.values(r.tokenRefs).flat().includes(token.metadata.id)).map(r=>r.id);
    return {canonicalPath:token.metadata.id,publicPath:prepared.names.byId.get(token.metadata.id),cssPath:cssName(prepared.names.byId.get(token.metadata.id)!),type:token.type,semanticCategory:token.metadata.category,layer:token.metadata.layer,directDependencies:direct(token),transitiveDependencies:[...transitive].sort(),supportedScopes:Object.keys(token.variants??{}),sourceProfile:registry.profile,sourcePath:token.metadata.sourcePath,overrideProvenance:token.metadata.provenance,value:token.value,variants:token.variants,consumers:recipes};
   });
   const document=resolvePackage(prepared),resolved=resolveGraph(document);
   const defaultValues=Object.fromEntries([...resolved].map(([path,token])=>[path,token.$value]));
   writeFileSync(join(reportDirectory,'canonical-dependency-graph.json'),JSON.stringify({coreVersion:registry.coreVersion,axes:registry.axes,profile:registry.profile,verification,tokens:graph,defaultResolvedValues:defaultValues,diagnostics:prepared.diagnostics})+'\n');
   const contrast=registry.axes.appearance!.contexts.map(appearance=>{
    const draft=structuredClone(config);draft.axes!.selection.appearance=appearance;
    const document=generateTokenDocument(draft);
    const graph={theme:document.theme.map(t=>({id:t.id,exportId:t.id,light:t.light.colorRef,dark:t.dark.colorRef,lightColorValue:t.light,darkColorValue:t.dark} as ResolvedAlias)),colors:[...document.colors,...document.colorRoles],foundations:document.foundations,opacity:document.opacity};
    return {appearance:document.appearanceContext,registry:document.contrastRegistry,checks:contrastReport(graph,draft.themes.contrast,document.appearanceContext.contrastLevel).filter(check=>check.theme===document.appearanceContext.colorMode)};
   });
   writeFileSync(join(reportDirectory,'canonical-contrast.json'),JSON.stringify(contrast)+'\n');
   if(process.env.ALMA_CSS_CHECK_PATH)writeFileSync(process.env.ALMA_CSS_CHECK_PATH,css);
   console.log('Verified DTCG resolver',verification);
  }
  expect(flatten(resolvePackage(prepared)).size).toBe(prepared.tokens.length);
 },120000);
 it('exports selected facets consistently while retaining only necessary token dependencies',async()=>{
  const registry=readRegistry(config);
  const groups=new Map(exportFacetGroups(registry).map(group=>[group.id,group.values]));
  expect(groups.get('intent')).toEqual(expect.arrayContaining(['action','neutral','info','warning','danger','success']));
  expect(groups.get('treatment')).toEqual(['solid','subtle','transparent']);
  expect(groups.get('prominence')).toEqual(['low','medium','high']);
  expect(groups.get('state')).toEqual(expect.arrayContaining(['default','hover','pressed','focused','selected','disabled']));
  expect(groups.get('channel')).toEqual(expect.arrayContaining(['background','foreground','border']));
  expect(groups.get('semanticRole')).toContain('subhead');
  expect(groups.get('recipe')).toContain('Button');
  const filtered:ExportOptions={prefix:'alma',excludedFacets:{intent:['info'],treatment:['transparent'],state:['disabled'],prominence:['high'],component:['button'],recipe:['Button'],semanticRole:['subhead'],colorRole:['info']}};
  const prepared=prepareRegistry(registry,filtered);
  const selected=new Set(prepared.tokens.map(token=>token.metadata.id));
  const requested=registry.tokens.filter(token=>requestedToken(token,filtered));
  expect(selected.size).toBeLessThan(registry.tokens.length);
  expect(requested.every(token=>selected.has(token.metadata.id))).toBe(true);
  expect(prepared.componentRecipes!.recipes.some(recipe=>recipe.id==='Button')).toBe(false);
  expect(prepared.tokens.some(token=>token.metadata.family==='typography'&&token.metadata.semanticRole?.[0]==='subhead')).toBe(false);
  // Excluded colors may remain only if an included token needs their alias target.
  const byId=new Map(registry.tokens.map(token=>[token.metadata.id,token]));
  const closure=new Set(requested.map(token=>token.metadata.id));
  for(const id of closure){const token=byId.get(id)!;for(const reference of dependencies([token.value,token.variants]))closure.add(reference);}
  expect(selected).toEqual(closure);
  for(const appearance of registry.axes.appearance.contexts){
   const doc=resolvePackage(prepared,{appearance});
   expect(flatten(doc).size).toBe(selected.size);
   expect(resolveGraph(doc).size).toBe(selected.size);
  }
  const diff=await buildDiff(resolvePackage(prepared),resolvePackage(prepareRegistry(registry,options)),filtered);
  expect(diff.metadata.removed).toEqual([]);
  const css=registryCss(registry,filtered),names=new Set([...css.matchAll(/(--[\w-]+):/g)].map(match=>match[1]).filter(name=>!name.startsWith('--alma-effect-background-')||!name.endsWith('-filter')));
  expect(names).toEqual(new Set(prepared.tokens.filter(t=>t.metadata.layer!=='component').map(t=>cssName(prepared.names.byId.get(t.metadata.id)!))));
  expect(prepareSelectedExport(registry,'scss','dark','compact','alma',filtered.excludedFacets!)).not.toContain('--alma-typography-subhead-sm-fontsize:');
  const ts=registryTypeScript(registry,filtered);
  expect(ts).not.toContain('alma.typography.subhead.sm.fontsize');
  const recipes=JSON.parse(prepareSelectedExport(registry,'component-recipes','light','default','alma',filtered.excludedFacets!));
  expect(recipes.recipes.some((recipe:{id:string})=>recipe.id==='Button')).toBe(false);
  // When explicitly exporting only color roles, unused roles can be removed entirely.
  const roles=selectTokens(registry,{prefix:'alma',layers:['semantic'],excludedFacets:{family:groups.get('family')!.filter(family=>family!=='role'),colorRole:['info']}});
  expect(roles.some(token=>token.metadata.family==='role'&&token.metadata.semanticRole?.join('/')==='info')).toBe(false);
  expect(roles.some(token=>token.metadata.family==='palette')).toBe(true);
 },60000);
 it('rejects flattened CSS name collisions between independent identities',()=>{
  const metadata={sourcePath:'test',owner:'alma',layer:'primitive',category:'color',family:'palette',provenance:'test'} as const;
  const tokens=[{metadata:{...metadata,id:'first',property:'500',semanticRole:['blue-500']},type:'color',value:'#000000'},{metadata:{...metadata,id:'second',property:'500',semanticRole:['blue','500']},type:'color',value:'#000000'}] as SourceToken[];
  const registry={tokens,diagnostics:[],axes:{appearance:{default:'light',contexts:['light']},density:{default:'default',contexts:['default']},platform:{default:'web',contexts:['web']},viewport:{default:'desktop',contexts:['desktop']}},coreVersion:44,profile:{id:'test',version:1},breakpoints:{}} satisfies Registry;
  expect(()=>registryCss(registry,options)).toThrow(/Flattened CSS name/);
  expect(publicName({...metadata,id:'violete',property:'500',semanticRole:['violete']},options)).toBe('alma.color.palette.violet.500');
 });
});
