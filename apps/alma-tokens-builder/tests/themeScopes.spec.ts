import {expect,it} from 'vitest';
import {applySystemPreset,defaultConfig} from '../src/theme/editor/domain';
import {normalizeEditorConfig} from '../src/theme/editor/normalizeConfig';
import {duplicatePart,nest} from '../src/theme/editor/workbench/product/contracts/layoutTree';
import {copiedInstances,assignTheme,emptyScopes,portableScopes,themeHierarchy,themeRegistry,deleteTheme,themeUses} from '../src/theme/editor/themeScopes';
import {offsetStep,saveKeyColors} from '../src/theme/editor/metaColors';
import {emptyProduct,type Node} from '../src/theme/editor/workbench/product/contracts/model';
import {scopeRegistry,syntaxWarnings} from '../src/theme/editor/scopeColors';
import {sourceDocument,importScopeAssignments,importPattern} from '../src/theme/editor/workbench/product/contracts/scopeDelivery';
import {scopeStyles} from '../src/theme/editor/engine/scopeStyles';
import {scopeExample,exampleItem} from '../src/theme/editor/workbench/product/contracts/scopeExample';
import {scopeInput,walkScopes} from '../src/theme/editor/workbench/product/contracts/scopeContext';
import {resolve} from '../src/theme/editor/workbench/product/contracts/resolve';
import {productCatalog} from '../src/theme/editor/workbench/product/axes';
import {setInteractiveBase} from '../src/theme/editor/interactiveInheritance';

const tree=(input?:ReturnType<typeof scopeInput>)=>resolve(scopeExample(),{catalog:productCatalog,dimensions:{},variants:{}},'article',{},input);
const scopes=()=>{
 const scopes=emptyScopes();
 scopes.definitions=[
  {id:'midnight',domain:'syntax',name:'Midnight',extends:'night',values:{}},
  {id:'paper',domain:'syntax',name:'Paper',values:{'code/surface/background':'neutral/100'}},
  {id:'ui-paper',domain:'ui',name:'Paper',values:{accent:'accent/600'}},
 ];
 for(const domain of ['syntax','ui'] as const){
  assignTheme(scopes,exampleItem,'article/playground',domain,{mode:'local',themeId:domain==='ui'?'dark':'midnight'});
  assignTheme(scopes,exampleItem,'article/example',domain,{mode:'root'});
 }
 for(const id of ['nested','sibling'])assignTheme(scopes,exampleItem,'article/'+id,'syntax',{mode:'local',themeId:'midnight'});
 return scopes;
};

it('runs the actual Product composition, resolves both tables, transfers a Pattern and rebases live Root',()=>{
 const config=defaultConfig();
 applySystemPreset(config,'alma-default');
 const saved=normalizeEditorConfig(config);
 saveKeyColors(saved,[{name:'accent',light:'accent/500',dark:'accent/400'}]);
 setInteractiveBase(saved,'theme/default/models/surface/intent/accent/treatment/solid/prominence/high','light','theme/default/meta/color/accent');
 const project=scopes();
 saved.themes.default!.scopes=project;
 const data={...scopeStyles(saved),scopes:project};
 const instance=tree();
 expect(instance.issues.filter(i=>!i.warning)).toEqual([]);
 expect(scopeExample().overrides).toEqual({});
 const other=tree(scopeInput(data,'other'));
 function check(){
  const reg=themeRegistry(data.builtins,project,new Set(Object.keys(data.palette)));
  const rendered=tree(scopeInput(data,exampleItem));
  const results=walkScopes(instance.roots,reg,project.instances[exampleItem]);
  function checkNode(node:Node) {
   expect(node.envVars!.themes).toEqual(results.get(node.path));
   expect(node.envVars).not.toHaveProperty('styles');
   for(const slot of Object.values(node.slots))slot.forEach(checkNode);
  }
  rendered.roots.forEach(checkNode);
  return ['article','playground','playgroundCode','playgroundAction','example','nested','sibling'].map(id=>{
   const row=results.get('article/'+id)!;
   return [row.syntax.id,reg.values(reg.lookup('ui',row.ui.id)).accent.ref];
  });
 }
 expect(check()).toEqual([['day','accent/500'],['midnight','accent/400'],['midnight','accent/400'],['midnight','accent/400'],['day','accent/500'],['midnight','accent/500'],['midnight','accent/500']]);
 const delivery={itemId:exampleItem,definitionId:'article',product:scopeExample(),data};
 const serialized=(pattern:boolean)=>JSON.stringify(sourceDocument(saved,delivery,pattern));
 expect(importScopeAssignments(serialized(false),delivery,emptyScopes())).toEqual(project);
 const host={...emptyScopes(),rootThemes:{syntax:'paper'},definitions:project.definitions.filter(d=>d.id==='paper')};
 const raw=serialized(true);
 expect(scopeExample()).toEqual(delivery.product);
 const ctx={catalog:productCatalog,dimensions:{},variants:{}};
 const first=importPattern(raw,emptyProduct(),host,ctx);
 const second=importPattern(serialized(true),first.product,first.scopes,ctx);
 expect(second.itemId).not.toBe(first.itemId);
 expect(second.scopes.definitions.map(t=>t.name)).toEqual(['Paper','Midnight']);
 expect(second.scopes.rootThemes).toEqual({syntax:'paper'});
 expect(second.product.overrides).toEqual({});
 assignTheme(second.scopes,first.itemId,'article/playground','syntax',{mode:'inherit'});
 expect(second.scopes.instances[second.itemId]['article/playground'].syntax).toEqual({mode:'local',themeId:'midnight'});
 const moved=importScopeAssignments(raw,{...delivery,itemId:'other'},host);
 const imported=themeRegistry(data.builtins,moved,new Set(Object.keys(data.palette)));
 const transferred=walkScopes(tree().roots,imported,moved.instances.other);
 expect(transferred.get('article/playground')!.syntax.id).toBe('midnight');
 expect(transferred.get('article/example')!.syntax.id).toBe('paper');
 expect(moved.instances[exampleItem]).toBeUndefined();
 const pattern=portableScopes(project,exampleItem);
 expect(pattern.definitions.map(row=>row.id)).toEqual(['midnight']);
 expect(pattern.rootThemes).toEqual({});
 project.rootThemes={syntax:'paper',ui:'ui-paper'};
 expect(check()).toEqual([['paper','accent/600'],['midnight','accent/400'],['midnight','accent/400'],['midnight','accent/400'],['paper','accent/600'],['midnight','accent/600'],['midnight','accent/600']]);
 expect(other.roots[0].envVars!.themes.syntax.id).toBe('day');
 for(const d of ['ui','syntax'] as const)assignTheme(project,exampleItem,'article/playground',d,{mode:'inherit'});
 expect(check()).toEqual(['paper','paper','paper','paper','paper','midnight','midnight'].map(id=>[id,'accent/600']));
 expect(themeUses(project,'midnight')).toHaveLength(2);
 expect(()=>deleteTheme(project,'midnight')).toThrow();
 deleteTheme(project,'midnight','night');
 expect(check().at(-1)).toEqual(['night','accent/600']);
},45000);

it('validates explicit edges, missing steps and signed ordered offsets',()=>{
 const builtins=[{domain:'ui' as const,id:'light',name:'Light',values:{}},{domain:'syntax' as const,id:'day',name:'Day',values:{}}];
 const empty=emptyScopes();
 const reg=themeRegistry(builtins,empty,new Set());
 for(const themeId of ['day','missing'])expect(()=>reg.resolve(reg.root,'x',{ui:{mode:'local',themeId}})).toThrow();
 expect(()=>reg.resolve(reg.root,'x',{syntax:{mode:'unknown' as never}})).toThrow();
 expect(()=>themeRegistry(builtins,{...empty,definitions:[{...builtins[0],id:'x',extends:'x'}]},new Set())).toThrow(/Cyclic/);
 const shift=(n:number)=>offsetStep('accent','accent/500',[400,500,550,700],n,'solid/hover');
 expect([shift(-1),shift(0),shift(1)]).toEqual(['accent/400','accent/500','accent/550']);
 expect(()=>shift(3)).toThrow(/solid\/hover/);
 expect(()=>offsetStep('accent','accent/500',[400,600],0,'pressed')).toThrow();
});

it('copies explicit assignments with fresh IDs and keeps them when the branch is reparented',()=>{
 const fixture=scopeExample(),d=fixture.definitions.article,source=scopes(),parts=new Map<string,string>();
 const clone=duplicatePart(d,'playground',fixture,parts);
 const instances=copiedInstances(source,{definition:d.id,parts})!;
 const entries=instances[exampleItem];
 expect(entries['article/'+clone]).toEqual(entries['article/playground']);
 expect(entries['article/'+parts.get('example')].syntax).toEqual({mode:'root'});
 nest(d,d.parts.find(row=>row.id===clone)!,'sibling');
 const next=resolve(fixture,{catalog:productCatalog,dimensions:{},variants:{}},'article');
 const builtins=['light','dark','day','night'].map((id,i)=>({id,name:id,domain:i<2?'ui' as const:'syntax' as const,values:i<2?{accent:'accent/500'}:{'code/surface/background':'neutral/100'}}));
 const registry=themeRegistry(builtins,source,new Set(['accent/500','accent/600','neutral/100']));
 expect(walkScopes(next.roots,registry,entries).get('article/'+clone)?.ui.id).toBe('dark');
 const duplicate=copiedInstances(source,{from:exampleItem,to:'copy'})!;
 expect(duplicate.copy).toEqual(source.instances[exampleItem]);
 expect(duplicate.copy).not.toBe(source.instances[exampleItem]);
});

it('keeps explicit Root even when equal, uses domain defaults and rejects invalid roles and references',()=>{
 const config=defaultConfig();
 applySystemPreset(config,'alma-default');
 const saved=normalizeEditorConfig(config);
 const data=scopeStyles(saved);
 const choices=Object.keys(data.palette).map(name=>({name}));
 const state=emptyScopes();
 state.definitions.push({id:'custom',domain:'syntax',name:'Custom',values:{'code/syntax/keyword':'neutral/100'}});
 const reg=scopeRegistry(saved,choices,state);
 const base=reg.resolve(reg.root,'outer');
 const child=reg.resolve(base,'inner',{syntax:{mode:'root'}});
 expect(child.syntax.id).toBe(base.syntax.id);
 expect(child.syntax.trace).toHaveLength(2);
 const local=reg.resolve(base,'outer',{syntax:{mode:'local',themeId:'night'}});
 const reset=reg.resolve(local,'inner',{syntax:{mode:'root'}});
 expect(reset.syntax.id).toBe('day');
 expect(reset.syntax.trace.join(' ')).toContain('Local → Night');
 expect(reg.values(reg.lookup('syntax','custom'))['code/syntax/comment'].from).toBe('day');
 const unchanged=JSON.stringify(state);
 const values=reg.values(reg.lookup('syntax','custom'));
 const background=values['code/surface/background'];
 expect(syntaxWarnings({...values,'code/syntax/keyword':background},new Map(Object.entries(data.palette)),4.5).join(' ')).toContain('1.00:1');
 expect(JSON.stringify(state)).toEqual(unchanged);
 state.definitions[0].extends='light';
 expect(()=>scopeRegistry(saved,choices,state)).toThrow(/incompatible/);
 delete state.definitions[0].extends;
 for(const bad of [{'code/syntax/comment':'neutral/4242'},{accent:'accent/500'}] as Record<string,string>[]){
  state.definitions[0].values=bad;
  expect(()=>scopeRegistry(saved,choices,state)).toThrow(/unresolved token/);
 }
 expect(()=>reg.resolve(reg.root,'node',{syntax:{mode:'local',themeId:''}})).toThrow(/Missing/);
});

it('orders nested themes by parent, keeps the two domains separate and retains the complete chain in a pattern',()=>{
 const project=emptyScopes();
 const key='code/syntax/keyword';
 const builtins=[
  {id:'light',name:'Light',domain:'ui' as const,values:{}},
  {id:'day',name:'Day',domain:'syntax' as const,values:{[key]:'info/600'}},
  {id:'night',name:'Night',domain:'syntax' as const,values:{[key]:'info/300'}},
 ];
 project.definitions=[
  {id:'ocean',domain:'syntax',name:'Ocean',extends:'midnight',values:{}},
  {id:'paper',domain:'ui',name:'Paper',values:{}},
  {id:'midnight',domain:'syntax',name:'Midnight',extends:'night',values:{[key]:'accent/400'}},
 ];
 const registry=themeRegistry(builtins,project,new Set(['info/600','info/300','accent/400']));
 const paths=(domain:'syntax'|'ui')=>themeHierarchy(registry,domain,project).map(({ancestors,theme})=>
  [...ancestors,theme].map(row=>row.id).join('/'));
 expect(paths('syntax')).toEqual(['day','night','night/midnight','night/midnight/ocean']);
 expect(paths('ui')).toEqual(['light','light/paper']);
 expect(registry.values(registry.lookup('syntax','ocean'))[key]).toEqual({ref:'accent/400',from:'midnight'});
 assignTheme(project,exampleItem,'article/playground','syntax',{mode:'local',themeId:'ocean'});
 expect(portableScopes(project,exampleItem).definitions.map(row=>row.id)).toEqual(['ocean','midnight']);
});
