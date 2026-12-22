import {keyColorReference} from './keyColorReference';
import {backgroundEffectTokens} from './backgroundEffects';
import {createColorMaterializer} from '../colorMaterialization';
import {computed,type ComputedRef} from 'vue';
import {useThemeBuilderStore} from './store';
import {appearancePath,resolveGeometryToken,surfaceOpacityRoleId} from './tokenArchitecture';
import type {EditorTokenType,InspectedToken,ReferenceCandidate} from './tokenAuthoring';
import {referenceProblem,inspectToken} from './tokenAuthoring';
const geometryCache=new WeakMap<Map<string,InspectedToken>,Map<string,unknown>>();
const colorCaches=new WeakMap<Map<string,InspectedToken>,{materializer:ReturnType<typeof createColorMaterializer>;values:Map<string,string|undefined>}>();
const catalogs=new WeakMap<object,ComputedRef<Map<string,InspectedToken>>>();
export function useTokenAuthoring(){
 const store=useThemeBuilderStore();let index=catalogs.get(store);
 if(!index){index=computed(()=>{
  const output=new Map<string,InspectedToken>(),g=store.generated;
  for(const token of g.foundations)output.set(token.name,{path:token.name,type:token.kind==='opacity'?'number':'dimension',resolved:token.value});
  for(const token of g.colors)output.set(token.name,{path:token.name,type:'color',resolved:token.hex,palette:{family:token.name.slice(0,token.name.lastIndexOf('/')),step:token.step}});
  for(const token of g.colorRoles)output.set(token.name,{path:token.name,type:'color',resolved:token.hex,palette:{family:token.name.slice(0,token.name.lastIndexOf('/')),step:token.step},...token.sourceRef!==token.name?{references:{reference:token.sourceRef}}:{}});
  for(const token of g.canonicalTheme){const path=appearancePath(token);output.set(path,{path,label:token.label,type:'color',theme:path.split('/')[1],references:{light:token.light,dark:token.dark},values:{light:token.lightHex,dark:token.darkHex},opacityReferences:{light:token.lightColorValue?.opacityRef??token.lightOpacityRef??token.lightAlphaRef??'',dark:token.darkColorValue?.opacityRef??token.darkOpacityRef??token.darkAlphaRef??''},origin:token.lightOrigin,origins:{light:token.lightOrigin,dark:token.darkOrigin}});}
  for(const token of [...g.components,...g.themeGeometry])output.set(token.id,{path:token.id,type:'dimension',references:{reference:token.reference??'',...token.density},resolved:token.value,origin:token.origin});
  for(const token of g.opacity)output.set(token.id,{path:token.id,type:'number',references:{reference:token.reference},resolved:g.foundations.find(f=>f.name===token.reference)?.value});
  for(const effect of backgroundEffectTokens(store.config.axes!.appearance[g.context.appearance]!))output.set(effect.id,{path:effect.id,type:'dimension',...(effect.reference===undefined?{resolved:effect.value}:{references:{reference:effect.reference},resolved:g.foundations.find(token=>token.name===effect.reference)?.value})});
  for(const token of g.platform)output.set(token.id,{path:token.id,type:'dimension',resolved:token.value});
  for(const token of g.typography)output.set(token.id,{path:token.id,type:'typography',resolved:{...token}});
  return output;
 });catalogs.set(store,index)}
 function resolved(path:string,mode='light'):unknown {
  path=keyColorReference(path);
  const token=index!.value.get(path);if(!token)return;
  if(token.type==='color'){
   let cached=colorCaches.get(index!.value);if(!cached){const g=store.generated;cached={materializer:createColorMaterializer(g.canonicalTheme.map(token=>({...token,id:appearancePath(token)})),[...g.colors,...g.colorRoles],g.foundations,store.config.opacity),values:new Map()};colorCaches.set(index!.value,cached);}
   const key=path+'|'+mode;if(!cached.values.has(key)){try{const color=cached.materializer.resolve(path,mode==='dark'?'dark':'light'),channels=[color.r,color.g,color.b].map(c=>Math.round(c*255));cached.values.set(key,color.a===1?'#'+channels.map(c=>c.toString(16).padStart(2,'0')).join('').toUpperCase():`rgba(${channels.join(', ')}, ${color.a})`);}catch{cached.values.set(key,undefined);}}return cached.values.get(key);
  }
  if(token.values)return token.values[mode];if(token.resolved!==undefined)return token.resolved;
  if(token.type==='dimension'){let cache=geometryCache.get(index!.value);if(!cache){cache=new Map();geometryCache.set(index!.value,cache)}const key=path+'|'+mode;if(!cache.has(key)){try{cache.set(key,resolveGeometryToken([...store.generated.components,...store.generated.themeGeometry],store.generated.foundations,path,['default','compact','comfortable'].includes(mode)?mode as 'default':store.config.axes!.selection.density))}catch{cache.set(key,undefined)}}return cache.get(key)}
 }
 function candidates(options:readonly {value:string|number;label:string}[],type:EditorTokenType,mode='light',target=''):ReferenceCandidate[]{return options.map(option=>{const path=String(option.value),token=index!.value.get(path),reason=token?token.type!==type?'Incompatible token type.':target?referenceProblem(index!.value,target,path,mode):undefined:'Target is absent from the generated inventory.';return {path,label:option.label,type:token?.type??type,resolved:resolved(path,mode),mode,theme:token?.theme,palette:token?.palette,compatible:!reason&&resolved(path,mode)!==undefined,reason:reason??(resolved(path,mode)===undefined?'The source value is unresolved.':undefined)}})}
 function surfaceRootOpacity(treatment:string,state:string){
  const value=resolved(surfaceOpacityRoleId(treatment,state,'root'));
  return typeof value==='number'?value:1;
 }
 return {index:index!,resolved,surfaceRootOpacity,candidates,problem:(target:string,source:string,mode:string)=>referenceProblem(index!.value,target,keyColorReference(source),mode),inspect:(path:string,mode:string)=>inspectToken(index!.value,keyColorReference(path),mode)};
}
