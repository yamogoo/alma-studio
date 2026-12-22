import {checkRules,effective} from '../../motion/rules';
import type {ScopeData} from '../../../scopeColors';
import {parseTokenJson} from '../../../importSafety';
import {copy,mergeLayer,validId} from './model';
import {pack,unpack,validate} from './document';
import {domains,portableScopes,type ThemeScopes} from '../../../themeScopes';
import type {ThemeBuilderConfig} from '../../../domain';
import type {Context,Product} from './model';

export type ScopeDelivery={
 itemId:string; definitionId:string; product:Product; data:ScopeData;
 specimen?:{theme:string;density:string;platform:string};
 durations?:import('../../motion/rules').Durations;
};
export function saveFile(name:string,body:string) {
 const link=document.createElement('a');
 link.href=URL.createObjectURL(new Blob([body],{type:name.endsWith('.html')?'text/html':'application/json'}));
 link.download=name;
 link.click();
 setTimeout(()=>URL.revokeObjectURL(link.href),0);
}

// Include definitions reachable through parts, public slots and API inheritance only.
export function compositionProduct(product:Product,definitionId:string) {
 const layer=mergeLayer(product);
 const used=new Set<string>();
 function visit(id:string){
  if(used.has(id))return;
  const def=layer.definitions[id];
  if(!def)return;
  used.add(id);
  for(const part of def.parts)visit(part.component);
  for(const slot of def.slots)for(const rule of slot.accept)visit(rule.component);
  if(def.inheritedApi)visit(def.inheritedApi);
 }
 visit(definitionId);
 if(!used.size)throw Error('Missing composition '+definitionId);
 const result=copy(product);
 for(const bag of [result,result.extends])if(bag){
  for(const id of Object.keys(bag.definitions))if(!used.has(id))delete bag.definitions[id];
  for(const id of Object.keys(bag.overrides))if(!used.has(id))delete bag.overrides[id];
 }
 return result;
}

export function sourceDocument(config:ThemeBuilderConfig,delivery:ScopeDelivery,pattern:boolean) {
 const {itemId,definitionId,product,data}=delivery;
 const instances={[itemId]:data.scopes.instances[itemId]??{}};
 const scopes=pattern?portableScopes(copy(data.scopes),itemId):{...data.scopes,instances};
 return {format:pattern?'alma.pattern':'alma.composition',version:1,domains,itemId,definitionId,product:pack(compositionProduct(product,definitionId)),
   themes:{default:{...config.themes.default,scopes},surfaceBases:config.themes.surfaceBases,stateOverrides:config.themes.stateOverrides,
   transparency:config.themes.transparency},dependencies:data.builtins};
}

// Rebind to an existing instance. Only the project import owns the host palette.
export function importScopeAssignments(raw:string,target:Pick<ScopeDelivery,'product'|'itemId'|'definitionId'>,host:ThemeScopes){
 const doc=parseTokenJson(raw,'product') as ReturnType<typeof sourceDocument>;
 if(doc?.version!==1||!['alma.pattern','alma.composition'].includes(doc.format))throw Error('Expected an Alma pattern or composition.');
 const source=mergeLayer(unpack(doc.product)).definitions;
 const selected=mergeLayer(target.product).definitions;
 if(!validId(doc.definitionId)||!source[doc.definitionId]||!selected[target.definitionId])throw Error('Missing composition definition.');
 function containerPath(defs:typeof source,root:string,parts:string[]){
  let def=defs[root];
  for(const [index,id] of parts.entries()){
   const part=def?.parts.find(p=>p.id===id);
   if(!part)return false;
   if(index===parts.length-1)return part.component==='container';
   def=defs[part.component];
  }
  return false;
 }
 const input=doc.themes.default.scopes;
 const result=copy(host);
 const rows=input.instances[doc.itemId]??{};
 const bindings:typeof rows={};
 for(const [path,row] of Object.entries(rows)){
  const [owner,...ids]=path.split('/');
  if(owner!==doc.definitionId||!containerPath(source,owner,ids)||!containerPath(selected,target.definitionId,ids))
   throw Error('Missing matching Container · '+path);
  bindings[target.definitionId+'/'+ids.join('/')]=row;
 }
 for(const def of input.definitions){
  const existing=result.definitions.find(d=>d.id===def.id);
  if(!existing)result.definitions.push(def);
  else if(JSON.stringify(existing)!==JSON.stringify(def))throw Error('Conflicting theme definition · '+def.name);
 }
 if(doc.format==='alma.composition')result.rootThemes=input.rootThemes;
 result.instances[target.itemId]=bindings;
 return result;
}

// A new instance keeps the host roots. Never overwrite a host definition on an ID collision.
export function importPattern(raw:string,host:Product,scopes:ThemeScopes,ctx:Context) {
 const doc=parseTokenJson(raw,'product') as ReturnType<typeof sourceDocument>;
 if(doc?.version!==1||doc.format!=='alma.pattern'||!validId(doc.definitionId))throw Error('Choose an Alma pattern.');
 const product=copy(host);
 const incoming=compositionProduct(unpack(doc.product),doc.definitionId);
 if(incoming.base.id!==host.base.id||incoming.base.revision!==host.base.revision)throw Error('Incompatible Product DS base.');
 const existing=mergeLayer(product),layer=mergeLayer(incoming);
 for(const [id,def] of Object.entries(layer.definitions)){
  if(!validId(id)||id!==def.id||ctx.catalog[id])throw Error('Invalid component ID · '+id);
  if(existing.definitions[id]){
   if(JSON.stringify(existing.definitions[id])!==JSON.stringify(def)||
      JSON.stringify(existing.overrides[id]??{})!==JSON.stringify(layer.overrides[id]??{}))
    throw Error('Conflicting component definition · '+id);
   continue;
  }
  product.definitions[id]=def;
  if(layer.overrides[id])product.overrides[id]=layer.overrides[id];
 }
 for(const [id,preset] of Object.entries(incoming.layoutPresets??{})){
  if(!validId(id))throw Error('Invalid preset · '+id);
  const presets=product.layoutPresets??={};
  if(presets[id]&&JSON.stringify(presets[id])!==JSON.stringify(preset))throw Error('Conflicting preset · '+id);
  presets[id]=preset;
 }
 const problem=validate(product,ctx).find(i=>!i.warning);
 if(problem)throw Error(problem.address+' · '+problem.reason);
 const itemId=crypto.randomUUID(),definitionId=doc.definitionId;
 const assigned=importScopeAssignments(raw,{product,itemId,definitionId},scopes);
 return {product,itemId,definitionId,name:layer.definitions[definitionId].name,scopes:assigned};
}

export async function exportComposition(delivery:ScopeDelivery,filename='composition.html',sheet=''){
 const product=compositionProduct(delivery.product,delivery.definitionId);
 const definitions=mergeLayer(product).definitions;
 for(const def of Object.values(definitions)){
  for(const part of new Set(['root',...(def.motion??[]).map(r=>r.part??'root')])){
   const rules=effective(definitions,def,part);
   if(!rules.length)continue;
   if(!def.parts.some(p=>p.id===part&&['button','iconButton'].includes(p.component)))throw Error('Missing motion target · '+part);
   const issue=checkRules(rules,delivery.durations??{});
   if(issue)throw Error(issue);
  }
 }
 async function read(file:string){
  const response=await fetch(import.meta.env.BASE_URL+'system/composition/'+file);
  if(!response.ok || response.headers.get('Content-Type')?.includes('text/html'))throw Error('Build the Web runtime before exporting HTML.');
  return response.text();
 }
 const [js,css]=await Promise.all([read('runtime.js'),read('runtime.css')]);
 const {scopes}=delivery.data;
 const instance=scopes.instances[delivery.itemId]??{};
 const data={...delivery.data,scopes:{...scopes,instances:{[delivery.itemId]:instance}}};
 const json=JSON.stringify({...delivery,product,data}).replaceAll('<','\\u003c');
 saveFile(filename,'<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>Alma composition</title><style>'+
  (css+'\n'+sheet).replace(/<\/style/gi,'<\\/style')+'</style><body><main id="app"></main><script type="application/json" id="composition">'+
  json+'</script><script>'+js.replace(/<\/script/gi,'<\\/script')+'</script></body></html>');
}
