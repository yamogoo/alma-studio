import type {ThemeBuilderConfig} from '../domain';
import {resolveFigmaOpacity} from '../../colorMaterialization';
import {serializeTokenPath} from '../../semanticPath';
import {readRegistry} from './registry';
import {prepareRegistry,resolvePackage} from './package';
import {flatten,put,resolveGraph,stableJson} from './graph';
import {publicComponentRecipes,COMPONENT_RECIPES_FILE} from './recipes';
import {EXTENSION,fail,isObject,type Document,type Registry,type SourceToken,type ExportOptions} from './types';

const collectionsOrder=['Foundations','Colors','Color Roles','Opacity','Theme','Geometry','Typography','Platform'];
const MAX_VARIABLES=5000;

interface VariableLocation {collection:string; name:string; path:string}
interface FigmaMode {id:string;name:string;file:string}
export interface FigmaCollectionExport {name:string;variableCount:number;axis?:string;modes:FigmaMode[];dependencies:string[]}
export interface FigmaVariablesExport {
 files:Record<string,string>;
 collections:FigmaCollectionExport[];
 tokenCount:number;
 aliasBindings:number;
 composedColorValues:number;
}

export function collectionName(token:SourceToken):string {
 const m=token.metadata;
 switch(m.family){
  case 'foundation':return 'Foundations';
  case 'palette':return 'Colors';
  case 'role':return 'Color Roles';
  case 'opacity':return 'Opacity';
  case 'typography':case 'typographyConfig':case 'weight':return 'Typography';
  case 'platform':return 'Platform';
  default:return m.category==='sizing'?'Geometry':'Theme';
 }
}

function variableName(token:SourceToken,includeAxes:boolean):string {
 const {id,family}=token.metadata;
 const name=family==='palette'?id.replace(/^colors\/primitive\//,''):family==='role'?id.replace(/^colors\/roles\//,''):serializeTokenPath(id,includeAxes);
 // Figma and DTCG reserve dots, braces and the metadata prefix. Preserve the
 // original canonical identity in metadata and escape literal percent signs too.
 return name.split('/').map(part=>part.replace(/[%.${}\x00-\x1f]/g,char=>'%'+char.charCodeAt(0).toString(16).toUpperCase().padStart(2,'0'))).join('/');
}

function fileName(name:string):string {
 return name.replace(/[%\\/:\x00-\x1f]/g,char=>'%'+char.charCodeAt(0).toString(16).toUpperCase().padStart(2,'0'));
}

function nativeValue(token:SourceToken,value:unknown):{type:SourceToken['type'];value:unknown} {
 switch(token.type){
  case 'color': {
   if(!isObject(value)||value.colorSpace!=='srgb'||!Array.isArray(value.components)||value.components.length!==3||value.components.some(channel=>typeof channel!=='number'||!Number.isFinite(channel)||channel<0||channel>1))fail('figma-color',token.metadata.id,'Expected a finite sRGB color.','Repair the source color.');
   const alpha=value.alpha??1;
   if(typeof alpha!=='number'||!Number.isFinite(alpha)||alpha<0||alpha>1)fail('figma-alpha',token.metadata.id,'Expected an alpha ratio between zero and one.','Repair the opacity reference.');
   const hex='#'+value.components.map(channel=>Math.round(channel*255).toString(16).padStart(2,'0')).join('').toUpperCase();
   return {type:'color',value:{colorSpace:'srgb',components:value.components,alpha,hex}};
  }
  case 'dimension': {
   if(!isObject(value)||value.unit!=='px'||typeof value.value!=='number')fail('figma-dimension',token.metadata.id,'Figma imports pixel dimensions.','Provide a pixel value.');
   return {type:'dimension',value};
  }
  case 'duration': {
   if(!isObject(value)||typeof value.value!=='number'||!['ms','s'].includes(String(value.unit)))fail('figma-duration',token.metadata.id,'Figma imports durations in seconds.','Provide a time value.');
   return {type:'duration',value:{value:value.unit==='ms'?value.value/1000:value.value,unit:'s'}};
  }
  case 'fontFamily': {
   if(typeof value!=='string'||!value.trim())fail('figma-font',token.metadata.id,'Figma imports a single font name as a string.','Provide the font family.');
   return {type:'fontFamily',value};
  }
  case 'fontWeight':case 'number': {
   if(typeof value!=='number'||!Number.isFinite(value))fail('figma-number',token.metadata.id,'Expected a finite numeric variable.','Repair the source number.');
   return {type:'number',value:token.metadata.category==='opacity'?resolveFigmaOpacity(value):value};
  }
  default:return fail('figma-type',token.metadata.id,`Figma mode import does not support ${token.type}.`,'Export this token using its DTCG type.');
 }
}

function importOrder(collections:FigmaCollectionExport[]):FigmaCollectionExport[] {
 const pending=[...collections],ordered:FigmaCollectionExport[]=[],done=new Set<string>();
 while(pending.length){
  const index=pending.findIndex(collection=>collection.dependencies.every(name=>done.has(name)));
  const [collection]=pending.splice(index<0?0:index,1);
  ordered.push(collection!);done.add(collection!.name);
 }
 return ordered;
}

function modeLabel(registry:Registry,axis:string|undefined,id:string):string {
 return axis==='appearance'?registry.appearanceContexts?.[id]?.label??id:id.charAt(0).toUpperCase()+id.slice(1);
}

/** Native Figma Variables mode documents, with one JSON file for every collection/mode. */
export function prepareFigmaVariables(config:ThemeBuilderConfig,options:ExportOptions={prefix:'alma'}):FigmaVariablesExport {
 return prepareFigmaRegistry(readRegistry(config,'srgb',options),options,config.settings?.includeSemanticAxis!==false);
}

export function prepareFigmaRegistry(registry:Registry,options:ExportOptions,includeAxes=true):FigmaVariablesExport {
 const prepared=prepareRegistry(registry,options);
 const groups=new Map<string,SourceToken[]>();
 for(const token of prepared.tokens){const collection=collectionName(token),group=groups.get(collection)??[];group.push(token);groups.set(collection,group);}
 const locations=new Map<string,VariableLocation>(),chunks=new Map<string,SourceToken[]>();
 for(const base of collectionsOrder){
  const tokens=groups.get(base);if(!tokens?.length)continue;
  for(let start=0;start<tokens.length;start+=MAX_VARIABLES){
   const name=tokens.length>MAX_VARIABLES?`${base} ${start/MAX_VARIABLES+1}`:base,chunk=tokens.slice(start,start+MAX_VARIABLES);
   const names=new Set<string>(),prefixes=new Set<string>();
   for(const token of chunk){
    const variable=variableName(token,includeAxes);
    if(names.has(variable))fail('figma-name-collision',token.metadata.id,`Duplicate name in ${name}: ${variable}.`,'Enable explicit semantic axes or repair the duplicate path.');
    names.add(variable);
    const parts=variable.split('/');for(let i=1;i<parts.length;i++)prefixes.add(parts.slice(0,i).join('/'));
   }
   for(const token of chunk){
    let variable=variableName(token,includeAxes);
    if(prefixes.has(variable)){
     let leaf=variable+'/root';while(names.has(leaf)||prefixes.has(leaf))leaf+='_';
     variable=leaf;names.add(variable);
    }
    locations.set(token.metadata.id,{collection:name,name:variable,path:variable.replaceAll('/','.')});
   }
   chunks.set(name,chunk);
  }
 }
 const files:Record<string,string>={},collections:FigmaCollectionExport[]=[];
 const contexts=new Map<string,{raw:ReturnType<typeof flatten>;resolved:ReturnType<typeof resolveGraph>}>();
 function contextValues(context:Record<string,string>){
  const key=JSON.stringify(context);let result=contexts.get(key);
  if(!result){const document=resolvePackage(prepared,context);result={raw:flatten(document),resolved:resolveGraph(document)};contexts.set(key,result);}
  return result;
 }
 let aliasBindings=0,composedColorValues=0;
 for(const [name,tokens]of chunks){
  const axes=[...new Set(tokens.flatMap(token=>Object.keys(token.variants??{})))];
  if(axes.length>1)fail('figma-collection-axes',name,'A collection varies across multiple independent axes.','Separate independent modes into collections.');
  const axis=axes[0],definition=axis?registry.axes[axis]:undefined;
  const modeIds=definition?[definition.default,...definition.contexts.filter(id=>id!==definition.default)]:['default'];
  if(modeIds.length>40)fail('figma-mode-limit',name,'Figma supports up to 40 modes per collection.','Reduce the number of appearance or density modes.');
  const collection:FigmaCollectionExport={name,variableCount:tokens.length,axis,modes:[],dependencies:[]};
  const dependencies=new Set<string>();
  for(const id of modeIds){
   const context=axis?{[axis]:id}:{},mode=modeLabel(registry,axis,id),file=`collections/${fileName(name)}/${fileName(mode)}.tokens.json`;
   if(Object.hasOwn(files,file))fail('figma-mode-name',name,`Duplicate mode file ${file}.`,'Give the modes distinct labels.');
   const doc:Document={$extensions:{'com.figma.modeName':mode,'org.alma.collection':name}};
   const {raw,resolved}=contextValues(context);
   for(const token of tokens){
    const location=locations.get(token.metadata.id)!,publicPath=prepared.names.byId.get(token.metadata.id)!;
    const source=raw.get(publicPath)!,result=resolved.get(publicPath)!;
    const native=nativeValue(token,result.$value),extensions:Record<string,unknown>={[EXTENSION]:source.$extensions?.[EXTENSION]};
    if(token.metadata.category==='opacity')extensions['com.figma.scopes']=['OPACITY'];
    const compositions=token.extensions?.['org.alma.colorCompositions'];
    const composition=isObject(compositions)?compositions[context.appearance??registry.axes.appearance.default]:undefined;
    if(composition){extensions['org.alma.colorComposition']=composition;composedColorValues++;}
    if(typeof source.$value==='string'&&/^\{[^{}]+\}$/.test(source.$value)){
     const targetId=prepared.names.byName.get(source.$value.slice(1,-1)),target=targetId?locations.get(targetId):undefined;
     if(!target)fail('figma-alias',token.metadata.id,'Missing native alias target.','Include the referenced variable.');
     aliasBindings++;
     if(target.collection===name)native.value=`{${target.path}}`;
     else{
      dependencies.add(target.collection);
      extensions['com.figma.aliasData']={targetVariableSetName:target.collection,targetVariableName:target.name};
     }
    }
    put(doc,location.path,{$type:native.type,$value:native.value,$extensions:extensions});
   }
   files[file]=stableJson(doc);collection.modes.push({id,name:mode,file});
  }
  collection.dependencies=[...dependencies];collections.push(collection);
 }
 const ordered=importOrder(collections);
 const qualifiedNames=new Map([...locations].map(([id,location])=>[id,`${location.collection}/${location.name}`]));
 const recipes=publicComponentRecipes(registry,options,prepared.tokens,qualifiedNames);
 if(recipes)files[COMPONENT_RECIPES_FILE]=stableJson(recipes);
 files['manifest.json']=stableJson({format:'figma-variables-dtcg',collections:ordered,tokenCount:prepared.tokens.length,aliasBindings,composedColorValues,variables:Object.fromEntries(qualifiedNames),...options.excludedFacets?{excludedFacets:options.excludedFacets}:{},...recipes?{componentRecipes:COMPONENT_RECIPES_FILE}:{}});
 files['README.md']=[
  '# Alma Figma Variables',
  '',
  'Extract the archive. Open Variables in Figma and create the collections using the exact names below. Import the JSON files for each collection together, one file per mode. Use the mode column on the left as the default.',
  '',
  ...ordered.map(collection=>`- **${collection.name}** — ${collection.variableCount} variables · ${collection.modes.map(mode=>mode.name).join(', ')}`),
  '',
  'Cross-collection aliases resolve by collection and variable name. After creating all collections, reimport a mode if any references to a later collection were unresolved. Available modes depend on your Figma plan.',
  '',
  'Colors with non-unit opacity use exact sRGB values with alpha. Their color and opacity references are retained in `org.alma.colorComposition`; the native JSON importer does not document an alias-with-opacity format. Opacity numbers use percentages and duration values use seconds.',
  '',
  ...(recipes?['`recipes/components.json` contains the consumer recipes and their Figma variable references. `manifest.json` identifies all canonical token paths. Import the mode files from `collections/`.','']:[]),
  'Figma import documentation: https://help.figma.com/hc/en-us/articles/15343816063383-Modes-for-variables',
  '',
 ].join('\n');
 return {files,collections:ordered,tokenCount:prepared.tokens.length,aliasBindings,composedColorValues};
}
