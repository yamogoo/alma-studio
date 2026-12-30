import {platformEnabled} from './platformScope'
import {geometryContext} from './themeFacets'
import {disconnected} from './consumerScope'
import {isClassicVersion} from '@alma-tokens/tokens/recipe-facets'
import {classicPath} from './classicAppearance'
import {isSparseVersion,itemOnlyCardStates} from '@alma-tokens/tokens/recipe-facets'
import {sparsePath} from './sparseAppearance'
import {projectMaterials} from './materialAssets'
import {legacyTypographyBindings} from '@alma-tokens/typography'
import {activeLevels,surfaceContracts} from './surfaceContract'
import {borderContracts,borderPath} from './borderPattern'
import {archetypePath,archetypeName} from './archetypeRevision'
import type {RecipeCatalog} from './recipeCatalog'
import {neutralReference} from './recipeBindings';
import {activeTreatments,controlPaintState,buttonIntents,inputIntents,intentDefinitions} from './intentPolicy';
import {resolveStates,channelAllowed} from './projectInteraction';
import {materialFacet} from './materials';
import {materialOwners,materialParts,type MaterialOwner} from '@alma-tokens/tokens/materials';
import {logicalPadding,projectStyles} from './recipeStyles';
import {controlPath,CONTROL_SURFACE_ROOT,semanticAxes,appearanceReference,canonicalSemanticPath,SURFACE_MODEL_ROOT} from '../semanticPath';
import type {ResolvedAlias,ThemeBuilderConfig,TypographyRow} from './domain';
import {appearancePath,COMPONENT_APPEARANCE_CONTRACT_VERSIONS,COMPONENT_GEOMETRY_CONTRACT_VERSIONS,defaultRecipeCatalog,concreteAppearanceSlots,type ComponentDefinition,type ComponentToken,type ConcreteAppearanceBinding,type ConcreteMaterialization,type RecipeDefinition} from './tokenArchitecture';

export const COMPONENT_RECIPE_EXPORT_VERSION=2;
export interface RecipeTokenReferences {
 foundations:string[];
 effects:string[];
 geometry:string[];
 appearance:string[];
 composition:string[];
 typography:string[];
 materialized:string[];
}
export interface ComponentRecipeRecord extends RecipeDefinition {
 material?:ReturnType<typeof materialFacet>;
 contract?:{
  id:string;
  category:ComponentDefinition['category'];
  enabled:boolean;
  materialization:ConcreteMaterialization;
  appearanceContractVersion?:string;
  geometryContractVersion?:string;
  border?:ReturnType<typeof borderContracts>['button'];
  appearanceBindings:ConcreteAppearanceBinding[];
 };
 tokenRefs:RecipeTokenReferences;
}
export interface ComponentRecipeDocument {
 responsive?:Record<string,import('./dtcg/recipes').ResponsiveRecipe>
 surfaceContracts?:ReturnType<typeof import('./surfaceContract').surfaceContracts>;
 recipeOverrides?:import('./recipeStyles').RecipeOverrides;
 shapes?:ReturnType<typeof import('./shapeAssets').shapeManifest>;
 surfaceMaterials?:ReturnType<typeof import('./materials').materialDocument>;
 backgrounds?:import('@alma-tokens/tokens/backgrounds').BackgroundCollection;
 schemaVersion:typeof COMPONENT_RECIPE_EXPORT_VERSION;
 semanticCoreVersion:number;
 recipes:ComponentRecipeRecord[];
 publicNames?:Record<string,string>;
}
const within=(path:string,root:string)=>path===root||path.startsWith(root+'/');
const unique=(paths:string[])=>[...new Set(paths)].sort();

export function materialRecipe(owner: MaterialOwner): RecipeDefinition {
 const slot=materialParts[owner];
 const appearance=owner==='Surface'?'panel':owner.toLowerCase();
 return {id:owner,geometry:[appearance],appearance:[appearance],slots:[slot],anatomy:[slot],
  behavior:['Apply material only to '+slot+'. Preserve content, border, shadow and focus.'],
  styles:{base:{[slot]:{backgroundColor:{token:'theme/default/archetypes/'+appearance+({panel:'/background',popover:'/polarity/default/background',sidebar:'/mode/default/background'}[appearance] ?? '/background')}}},
   size:{md:{}},defaults:{size:'md',state:'default'},states:{default:{}},statePriority:['default'],variants:{},compoundVariants:[]},
  stateModel:['default']};
}

// These profiles publish a fixed typography vocabulary. Keep authored role
// exclusions in advanced-ds intact instead of silently substituting a role.
const typographyRows: Record<string, Record<string,string>> = {
 'apple-hig': {
  'label-sm':'subheadline', 'label-md':'headline', 'label-lg':'headline',
  'body-md':'body', 'body-sm':'footnote', 'caption-md':'caption', 'code-md':'body',
 },
 material3: {'caption-md':'body-sm', 'code-md':'body-md'},
};

// Both the inspector and export must use the same materialized slot when present.
export function recipeColorReference(id:string, bindings:ConcreteAppearanceBinding[], concrete:ReadonlySet<string>,revision?:ThemeBuilderConfig['themes']['revision'],catalog=defaultRecipeCatalog){
 const aliases=new Map<string,string>();
 const component=catalog.components.find(item=>item.id===id);
 const {control,border}=component&&catalog.bindings?.[component.recipe]||{}
 const owner='theme/default/'+component?.category+'/'+id;
 if(component && control!=='action' && concrete.size){
  for(const binding of bindings){
   const path=canonicalSemanticPath(owner+'/'+binding.slot);
   if(!concrete.has(path))continue;
   const part=control==='field'?binding.slot.split('/').find(key=>['container','value','placeholder','icon'].includes(key)):'';
   aliases.set(binding.source+'#'+part,path);
  }
 }
 const resolve=(token:string,slot:string)=>{
  if(control==='action' && token.startsWith(CONTROL_SURFACE_ROOT+'/')){
   const path=owner+'/controlSurface'+token.slice(CONTROL_SURFACE_ROOT.length);
   return concrete.has(path)?path:token;
  }
  if(control==='action' && token.startsWith(SURFACE_MODEL_ROOT+'/')){
   const path=owner+token.slice(SURFACE_MODEL_ROOT.length);
   return concrete.has(path)?path:token;
  }
  const part=control!=='field'?'':slot==='input'?'value':slot==='root'?(token.endsWith('/foreground')?'value':'container'):slot;
  return aliases.get(token+'#'+part)??token;
 };
 return (token:string,slot:string)=>{
   const path=resolve(token,slot)
   if(!revision||!border||!path.endsWith('/border')||path.includes('/accessibility/'))return path
   return borderPath(path,revision.borderBindings?.[border]??'default')
 }
}

export function recipeGeometryReference(component: ComponentDefinition, token: string, available: { has(path: string): boolean }) {
 const prefix = 'component/default/archetypes/';
 if (!token.startsWith(prefix)) return token;
 const local = token.slice(prefix.length);
 if (!component.geometryArchetypes.includes(local.split('/')[0])) return token;
 const candidate = 'component/default/' + component.category + '/' + component.id + '/' +
   (component.flatGeometry ? local.slice(local.indexOf('/') + 1) : local);
 return available.has(candidate) ? candidate : token;
}

/** Recipes exist independently of optional concrete aliases. References come from the generated inventory. */
export function componentRecipeRecords(config:ThemeBuilderConfig,geometry:ComponentToken[],appearance:ResolvedAlias[],compositions:ComponentToken[],typography:TypographyRow[],foundations:readonly {name:string}[],effects:readonly {id:string}[],catalog:RecipeCatalog=defaultRecipeCatalog):ComponentRecipeRecord[]{
 if(disconnected(config))return []
 const recipeIds=new Set(catalog.recipes.map(recipe=>recipe.id))
 if(recipeIds.size!==catalog.recipes.length)throw Error('Duplicate component recipe identity')
 const interaction=platformEnabled(config)?config.settings?.interaction:undefined
 const geometryPaths=geometry.map(token=>token.id),appearancePaths=appearance.map(appearancePath);
 // Local author coordinates enter recipes only through typed bindings.
 const localGeometry=Object.keys(config.components.variants??{})
 const paths=[...geometryPaths,...appearancePaths,...compositions.map(token=>token.id)];
 const rows=config.themes.revision?legacyTypographyBindings:typographyRows[config.typography.model ?? 'advanced-ds'];
 const groups=new Map<string,keyof RecipeTokenReferences>();
 for(const {name} of foundations)groups.set(name,'foundations');
 for(const {id} of effects)groups.set(id,'effects');
 for(const path of geometryPaths)groups.set(path,'geometry');
 for(const path of appearancePaths)groups.set(path,'appearance');
 for(const {id} of compositions)groups.set(id,'composition');
 for(const {id} of typography)groups.set('typography/'+id,'typography');
 const configMaterials=projectMaterials(config);
 const revision=config.themes.revision;
 const definitions=revision?intentDefinitions(config,'controlSurface'):[];
 const active=definitions.filter(d=>d.active);
 const button=revision?buttonIntents(config):undefined;
 const field=revision?inputIntents(config):undefined;
 const sparse=isSparseVersion(revision?.version)
 const neutral=active.some(d=>d.name==='neutral');
 const recipes=catalog.recipes.map(recipe=>configuredRecipe(config,recipe,catalog));
 const card=surfaceContracts(config)?.cardSurface
 if(card&&catalog.surfaceStyles)for(const [id,{states}] of Object.entries(card.recipes)){
  if(!card.intents.includes('neutral'))throw Error('Choose a replacement for the neutral CardSurface default')
  const interactive=sparse && catalog.bindings?.[id]?.interactiveSurface
  const intents=interactive&&itemOnlyCardStates(config.themes.revision?.version)?['item']:card.intents
  const styles=catalog.surfaceStyles(intents,card.treatments,states,card.materials)
  if(interactive&&!isClassicVersion(revision?.version))styles.defaults.intent='item'
  recipes.push({id,geometry:['card'],appearance:['cardSurface'],slots:['root'],anatomy:['root'],
    behavior:[],stateModel:states,styles})
 }
 if(catalog.materials&&configMaterials)for(const owner of materialOwners) {
  if(!recipes.some(r=>r.id===owner))recipes.push(materialRecipe(owner));
 }
 return recipes.map(recipe=>{
  const component=catalog.components.find(definition=>definition.recipe===recipe.id);
  const links=catalog.bindings?.[recipe.id]
  const control=links?.control
  const slots=control==='field'&&!isClassicVersion(revision?.version)
    ?concreteAppearanceSlots('input',field?.names)
    :links?.slots??[]
  const appearanceBindings=component?slots.filter(binding=>!sparse||!binding.slot.startsWith('treatment/subtle/')).map(binding=>{
   const path=controlPath(appearanceReference(binding.source),revision);
   const source=revision?archetypePath(sparse?path.replace('/controlSurface/intent/action/','/controlSurface/intent/neutral/'):path):path;
   if(revision && semanticAxes(source).intent==='neutral' && (!neutral || control==='field'&&!binding.slot.includes('intent/'))){
    const slot=canonicalSemanticPath('theme/default/'+component.category+'/'+component.id+'/'+binding.slot);
    const target=groups.has(slot);
    if(!target)throw Error('Activate neutral or explicitly bind '+slot);
    return {...binding,source:slot};
   }
   return {...binding,source};
  }):[];
  // Public action controls materialize the complete active Surface model.
  if(component&&control==='action')for(const source of appearancePaths){
   const root=revision?CONTROL_SURFACE_ROOT:SURFACE_MODEL_ROOT;
   if(button && !button.names.includes(semanticAxes(source).intent))continue;
   if(source.startsWith(root+'/'))appearanceBindings.push({slot:source.slice(root.length+1),source});
  }
  const bindingSources=new Set(appearanceBindings.map(binding=>binding.source));
  const compositionRoots=Object.values(recipe.composition??{}).map(path=>path.startsWith('view/')?`component/default/archetypes/${path}`:canonicalSemanticPath(path));
  const materialized=component?paths.filter(path=>{
   const [kind,,category,owner]=path.split('/');
   return (kind==='theme'||kind==='component')&&category===component.category&&owner===component.id;
  }):[];
  const tokenRefs:RecipeTokenReferences={
   foundations:[],effects:[],
   geometry:geometryPaths.filter(path=>!localGeometry.some(owner=>geometryContext(owner,path))&&recipe.geometry.some(owner=>within(path,`component/default/archetypes/${owner}`))),
   appearance:appearancePaths.filter(path=>bindingSources.has(path)||recipe.appearance.some(owner=>within(path,`theme/default/archetypes/${owner}`)||within(path,`theme/default/models/${owner}`))),
   composition:paths.filter(path=>compositionRoots.some(root=>within(path,root))),
   typography:typography.filter(row=>row.role===recipe.typography).map(row=>`typography/${row.id}`),
   materialized,
  };
  const concrete=new Set(materialized);
  const localColor=recipeColorReference(component?.id??'',appearanceBindings,concrete,revision,catalog);
  const states=resolveStates(interaction,recipe.id,recipe.stateModel).shared;
  const usable=(path:string)=>{
    const state=semanticAxes(path).state;
    return !state||states.includes(state)&&channelAllowed(interaction,path.split('/').at(-1)!);
  };
  if(interaction){
    tokenRefs.appearance=tokenRefs.appearance.filter(usable);
    tokenRefs.materialized=tokenRefs.materialized.filter(usable);
  }
  const styles=projectStyles(recipe.styles,(ref,slot)=>{
   if(interaction&&ref.token.startsWith('theme/')&&!usable(ref.token))return;
   if(rows && ref.field){
    const row=rows[ref.token.slice('typography/'.length)];
    if(row)ref={...ref,token:'typography/'+row};
   }
   if(revision&&!neutral && ref.token.startsWith(SURFACE_MODEL_ROOT+'/intent/neutral/')){
     ref={...ref,token:neutralReference(ref.token,control==='action')};
   }
   if(revision)ref={...ref,token:archetypePath(controlPath(ref.token,revision))};
   if(sparse){
     let token=revision?.version===52&&control==='action'?ref.token:ref.token.replace('/controlSurface/intent/action/','/controlSurface/intent/neutral/')
     if(links?.itemSurface&&token.startsWith(CONTROL_SURFACE_ROOT+'/intent/neutral/'))
       token=token.replace('controlSurface/intent/neutral','cardSurface/intent/item')
     if(revision?.version===52&&token.startsWith(CONTROL_SURFACE_ROOT+'/')){
       if(links?.selectionIntent&&revision.surfaces?.controlSurface?.selectionIntent)
         token=token.replace('/intent/accent/','/intent/'+revision.surfaces.controlSurface.selectionIntent+'/')
       const {intent,treatment,state}=semanticAxes(token)
       if(state)token=token.replace('/state/'+state+'/','/state/'+controlPaintState(revision,intent,treatment,state)+'/')
     }
     if(links?.selectedSource&&token.includes('/treatment/subtle/'))token=links.selectedSource+'/'+token.split('/').at(-1)
     ref={...ref,token:isClassicVersion(revision?.version)?classicPath(sparsePath(token)):sparsePath(token)}
   }
   const group=groups.get(ref.token);
   // Optional typography roles may be disabled by the author.
   if(!group && ref.field&&!revision)return;
   if(!group)throw new Error(`Unknown ${recipe.id} style token ${ref.token}`);
   tokenRefs[group].push(ref.token);
   if(!component)return ref;
   const candidate = group === 'geometry' ? recipeGeometryReference(component, ref.token, concrete)
    : group === 'appearance' ? localColor(ref.token,slot) : ref.token;
   if(candidate!==ref.token && !concrete.has(candidate)){
     if(!groups.has(candidate))throw Error('Unavailable recipe binding '+candidate)
     tokenRefs[group].push(candidate)
   }
   return candidate !== ref.token ? {token:candidate} : ref;
  },(axis,value)=>axis!=='state'||states.includes(value));
  for(const key of Object.keys(tokenRefs) as (keyof RecipeTokenReferences)[])tokenRefs[key]=unique(tokenRefs[key]);
  const owner=(card&&Object.hasOwn(card.recipes,recipe.id)?'Surface':recipe.id) as MaterialOwner;
  const owners=revision?{
    geometry:recipe.geometry.map(archetypeName),
    appearance:unique(recipe.appearance.map(owner=>owner==='icon'?'text':owner==='surface'?'controlSurface':archetypeName(owner)))
  }:{};
  const record={...recipe,...owners,stateModel:styles.statePriority,styles,tokenRefs,...(configMaterials && materialOwners.includes(owner)?{material:materialFacet(configMaterials,owner)}:{})};
  if(!component)return record;
  const enabled=config.components.enabled.includes(component.id);
  return {...record,contract:{
   ...(revision && links?.border?{border:borderContracts(revision)[links.border]}:{}),
   id:component.id,category:component.category,enabled,
   materialization:enabled?config.components.materialization?.[component.id]??component.materialization:'none',
   appearanceContractVersion:COMPONENT_APPEARANCE_CONTRACT_VERSIONS[component.id as keyof typeof COMPONENT_APPEARANCE_CONTRACT_VERSIONS],
   geometryContractVersion:COMPONENT_GEOMETRY_CONTRACT_VERSIONS[component.id as keyof typeof COMPONENT_GEOMETRY_CONTRACT_VERSIONS],
   appearanceBindings:interaction?appearanceBindings.filter(b=>usable(b.source)):appearanceBindings,
  }};
 });
}

/** Use the same active variant domain in the editor, compiler and recipe export. */
export function configuredRecipe(config:ThemeBuilderConfig,recipe:RecipeDefinition,catalog:RecipeCatalog=defaultRecipeCatalog):RecipeDefinition {
   const revision=config.themes.revision;
   if(!revision)return recipe;

   const owner=catalog.components.find(c=>c.recipe===recipe.id);
   const logical=(definition:RecipeDefinition)=>({...definition,styles:projectStyles(definition.styles,ref=>ref,undefined,logicalPadding)})
   if(!catalog.controlStyles||!owner?.appearanceOwners.includes('surface'))return logical(recipe);
   const levels=activeLevels(revision);
   const control=catalog.bindings?.[recipe.id]?.control
   const allowed=control==='action'?buttonIntents(config):control==='field'?inputIntents(config):undefined;
   const names=allowed?.names??intentDefinitions(config,'controlSurface').filter(d=>d.active).map(d=>d.name);
   return logical({...recipe,...(isClassicVersion(revision.version)&&control==='field'?{appearance:['inputSurface']}:{}),styles:catalog.controlStyles(recipe.id,{...(revision.version===52&&allowed?{treatments:activeTreatments(revision,control==='field'?'inputSurface':'controlSurface')}:{}),...(isSparseVersion(revision.version)?{version:revision.version}:{}),...(isClassicVersion(revision.version)&&control==='field'?{fieldConfig:config}:{}),intents:names,levels,
     defaultProminence:revision.prominence?.enabled?revision.prominence.defaultValue:undefined,
     defaultIntent:allowed?allowed.defaultName:recipe.styles.defaults.intent})})
 }
