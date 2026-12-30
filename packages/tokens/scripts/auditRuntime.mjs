import {readFileSync,writeFileSync,readdirSync,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join,relative,resolve} from 'node:path';
import {gzipSync,brotliCompressSync} from 'node:zlib';
import * as sass from 'sass';
import {readProfile} from './runtimeProfile.mjs';
import {references,validateCssGraph} from '@alma-tokens/core-tokens/css-scopes';

const repository=fileURLToPath(new URL('../../../',import.meta.url));
const reportDirectory=resolve(process.argv[3]??join(repository,'reports'));
const beforeFile=process.argv[2];
const migration=JSON.parse(readFileSync(join(repository,'reports/runtime-token-migration.json'),'utf8'));
const afterCss=readFileSync(join(repository,'packages/tokens/css/alma.css'),'utf8');
const canonicalReport=join(reportDirectory,'canonical-dependency-graph.json');
const prefix=/dsPrefix = "([^"]+)"/.exec(readFileSync(join(repository,'packages/tokens/prefix.ts'),'utf8'))[1];
const namespace=`--${prefix}-`;
// Previously generated comparison reports retain their original public names.
const currentCssPath=name=>{
 const previous=name.startsWith(namespace)?/^color-(bg|fg|border|icon)-(.+)$/.exec(name.slice(namespace.length)):null;
 return previous?`${namespace}color-${previous[2]}-${previous[1]}`:name;
};
let canonicalByCss=new Map();
try{canonicalByCss=new Map(JSON.parse(readFileSync(canonicalReport,'utf8')).tokens.map(token=>[currentCssPath(token.cssPath),token]));}catch(error){if(error.code!=='ENOENT')throw error;}
const contexts=['light','dark'].flatMap(theme=>['default','compact','comfortable'].flatMap(density=>['desktop','mobile'].map(viewport=>({theme,density,viewport,id:`${theme}/${density}/${viewport}`}))));

function effective(blocks,context){
 const values=new Map(),provenance=new Map();
 for(const [raw,block] of blocks){
  const media=raw.startsWith('@media ');
  if(media&&context.viewport!=='mobile')continue;
  const selector=media?raw.slice(raw.indexOf(')')+2):raw;
  const applies=selector.split(',').some(selector=>{
   selector=selector.trim();
   if(selector===':root')return true;
   const attr=selector.match(/^\[data-(theme|density)=["']?([\w-]+)["']?\]$/);
   return attr&&context[attr[1]]===attr[2];
  });
  if(!applies)continue;
  for(const [name,value] of block){values.set(name,value);provenance.set(name,raw);}
 }
 return {values,provenance};
}

function consumers() {
 const result=new Map();
 function visit(directory){
  for(const entry of readdirSync(directory,{withFileTypes:true})){
   const filename=join(directory,entry.name);
   if(entry.isDirectory()){if(!['node_modules','dist','storybook-static','.turbo','coverage'].includes(entry.name))visit(filename);continue;}
   if(!/\.(vue|scss|css|ts|md|mjs)$/.test(entry.name))continue;
   const source=readFileSync(filename,'utf8');
   const ids=new Set([...source.matchAll(/--(?:#\{\$prefix\}|\$\{dsPrefix\}|alma)-([\w-]+)/g)].map(match=>namespace+match[1]));
   for(const name of ids){const files=result.get(name)??[];files.push(relative(repository,filename));result.set(name,files);}
  }
 }
 visit(join(repository,'apps/alma-tokens-builder/src'));
 visit(join(repository,'packages/alma-ui/src'));
 return result;
}

function semanticIdentity(name){
 const local=name.slice(namespace.length),parts=local.split('-');
 if(parts[0]==='color'){
  if(parts[1]==='palette'||parts[1]==='role')return `colors/${parts[1]==='palette'?'primitive':'roles'}/${parts.slice(2).join('/')}`;
  if(parts[1]==='surface'){
   const [,,intent,treatment,prominence,state,channel]=parts;
   return `theme/default/models/surface/intent/${intent==='neutralinverse'?'neutralInverse':intent}/treatment/${treatment}/prominence/${prominence}/state/${state}/${{bg:'background',fg:'foreground',border:'border'}[channel]}`;
  }
 }
 // The source is the editable Vue calibration profile. Do not invent a Core
 // identity for a local contract that the canonical registry does not declare.
 return null;
}

function analyze(css,includeGraph=false){
 const blocks=readProfile(css),names=new Set([...blocks.values()].flatMap(block=>[...block.keys()]));
 const localNames=[...names].map(name=>name.slice(namespace.length));
 const namingOnly=[...new Set([...blocks.values()].flatMap(block=>[...block].filter(([name,value])=>{
  const deps=references(value);
  const identity=name=>migration.renamed[name.slice(namespace.length)]??name.slice(namespace.length);
  return deps.length===1 && value===`var(${deps[0]})` && identity(deps[0])===identity(name);
 }).map(([name])=>name)))];
 const internal=localNames.filter(name=>name.startsWith('theme-default-')||name.startsWith('profile-')||name.startsWith('component-default-')||name.startsWith('foundations-')||name.startsWith('colors-')||name.startsWith('color-roles-'));
 const dependencies=new Map(),byContext={},depths=[],unresolved=new Set(),cycles=new Set();
 for(const context of contexts){
  const {values,provenance}=effective(blocks,context);
  try{depths.push(...validateCssGraph(values).values());}catch(error){if(error.message.startsWith('Circular'))cycles.add(error.message);else if(error.message.startsWith('Unresolved'))unresolved.add(error.message);else throw error;}
  for(const [name,value] of values){
   const deps=references(value);const set=dependencies.get(name)??new Set();
   for(const dep of deps){set.add(dep);if(!values.has(dep))unresolved.add(dep);}
   dependencies.set(name,set);
  }
  if(includeGraph){
   const resolved=new Map();
   const expand=(name,seen=new Set())=>{
    if(resolved.has(name))return resolved.get(name);
    if(seen.has(name)||!values.has(name))return null;
    const next=new Set([...seen,name]);
    const value=values.get(name).replace(/var\(\s*(--[\w-]+)\s*\)/g,(_,id)=>expand(id,next)??`var(${id})`);
    resolved.set(name,value);return value;
   };
   byContext[context.id]=Object.fromEntries([...values].map(([name,value])=>[name,{expression:value,resolvedValue:expand(name),overrideProvenance:provenance.get(name)}]));
  }
 }
 const minified=sass.compileString(css,{style:'compressed'}).css;
 const metrics={totalDeclarations:[...blocks.values()].reduce((sum,block)=>sum+block.size,0),uniqueTokenNames:names.size,publicTokenNames:names.size-internal.length,internalRuntimeNames:internal.length,legacyAliases:namingOnly.length,renamedLegacyNames:localNames.filter(name=>Object.hasOwn(migration.renamed,name)&&migration.renamed[name]!==name).length,namingOnlyAliases:namingOnly.length,maximumDependencyDepth:Math.max(...depths),averageDependencyDepth:depths.reduce((sum,value)=>sum+value,0)/depths.length,unresolvedReferences:[...unresolved],circularDependencies:[...cycles],rawCssBytes:Buffer.byteLength(css),minifiedCssBytes:Buffer.byteLength(minified),gzipBytes:gzipSync(minified,{level:9}).length,brotliBytes:brotliCompressSync(minified).length};
 if(includeGraph){
  const fileConsumers=consumers();
  const reverse=new Map();
  for(const [old,name] of Object.entries(migration.renamed)){const ids=reverse.get(name)??[];ids.push(old);reverse.set(name,ids);}
  const allDeps=(name,seen=new Set())=>{for(const dep of dependencies.get(name)??[]){if(!seen.has(dep)){seen.add(dep);allDeps(dep,seen);}}return [...seen].sort();};
  const tokens=[...names].sort().map(name=>{
   const local=name.slice(namespace.length),scopeEntries=Object.entries(byContext).filter(([,values])=>values[name]!==undefined);
   const scopeValues=Object.fromEntries(scopeEntries.map(([context,values])=>[context,values[name]]));
   const hierarchy=local.split('-');
   const type=hierarchy[0]==='color'?'color':hierarchy[0]==='opacity'||hierarchy[0]==='zindex'||local.endsWith('fontweight')?'number':local.endsWith('fontfamily')?'fontFamily':hierarchy[0]==='motion'?(local.includes('duration')?'duration':'cubicBezier'):'dimension';
   const match=canonicalByCss.get(name);
   const canonicalPath=match?.canonicalPath??semanticIdentity(name)??`runtime/vue/${local}`;
   return {publicPath:name,canonicalPath,coreIdentity:!!match,sourceProfile:'Vue runtime profile',sourcePath:`scss/runtime/vueProfile.source.scss#${local}`,legacyPaths:reverse.get(local)??[],type,semanticCategory:hierarchy[0],directDependencies:[...dependencies.get(name)??[]].sort(),transitiveDependencies:allDeps(name),supportedScopes:Object.keys(scopeValues),values:scopeValues,consumers:fileConsumers.get(name)??[]};
  });
  writeFileSync(join(reportDirectory,'runtime-dependency-graph.json'),JSON.stringify({profile:'Vue runtime profile',contexts,tokens,consumerNote:'Static CSS/SCSS/TS references; Text.vue dynamically constructs typography paths.'})+'\n');
 }
 return metrics;
}
mkdirSync(reportDirectory,{recursive:true});
const after=analyze(afterCss,true);
const before=beforeFile?analyze(readFileSync(beforeFile,'utf8')):null;
writeFileSync(join(reportDirectory,'runtime-metrics.json'),JSON.stringify({before,after,method:'All declarations; dependency depth over twelve selected root contexts; Sass compressed then gzip level 9/Brotli. Legacy aliases counted from the migration manifest.'},null,2)+'\n');
console.log({before,after});
