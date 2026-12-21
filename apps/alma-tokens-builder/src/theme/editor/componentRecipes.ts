import {materialFacet} from './materials';
import {materialOwners,materialParts,type MaterialOwner} from '@alma-tokens/tokens/materials';
import {projectStyles} from './recipeStyles';
import {appearanceReference,canonicalSemanticPath,SURFACE_MODEL_ROOT} from '../semanticPath';
import type {ResolvedAlias,ThemeBuilderConfig,TypographyRow} from './domain';
import {appearancePath,COMPONENT_APPEARANCE_CONTRACT_VERSIONS,COMPONENT_GEOMETRY_CONTRACT_VERSIONS,CONCRETE_COMPONENTS,concreteAppearanceSlots,RECIPES,type ComponentDefinition,type ComponentToken,type ConcreteAppearanceBinding,type ConcreteMaterialization,type RecipeDefinition} from './tokenArchitecture';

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
  appearanceBindings:ConcreteAppearanceBinding[];
 };
 tokenRefs:RecipeTokenReferences;
}
export interface ComponentRecipeDocument {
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

/** Recipes exist independently of optional concrete aliases. References come from the generated inventory. */
export function componentRecipeRecords(config:ThemeBuilderConfig,geometry:ComponentToken[],appearance:ResolvedAlias[],compositions:ComponentToken[],typography:TypographyRow[],foundations:readonly {name:string}[],effects:readonly {id:string}[]):ComponentRecipeRecord[]{
 const geometryPaths=geometry.map(token=>token.id),appearancePaths=appearance.map(appearancePath);
 const paths=[...geometryPaths,...appearancePaths,...compositions.map(token=>token.id)];
 const rows=typographyRows[config.typography.model ?? 'advanced-ds'];
 const groups=new Map<string,keyof RecipeTokenReferences>();
 for(const {name} of foundations)groups.set(name,'foundations');
 for(const {id} of effects)groups.set(id,'effects');
 for(const path of geometryPaths)groups.set(path,'geometry');
 for(const path of appearancePaths)groups.set(path,'appearance');
 for(const {id} of compositions)groups.set(id,'composition');
 for(const {id} of typography)groups.set('typography/'+id,'typography');
 const configMaterials=config.themes.surfaceMaterials;
 const recipes = [...RECIPES];
 if(configMaterials)for(const owner of materialOwners) {
  if(!recipes.some(r=>r.id===owner))recipes.push(materialRecipe(owner));
 }
 return recipes.map(recipe=>{
  const component=CONCRETE_COMPONENTS.find(definition=>definition.recipe===recipe.id);
  const appearanceBindings=component?concreteAppearanceSlots(component.id).map(binding=>({...binding,source:appearanceReference(binding.source)})):[];
  // Button materializes the whole Surface model. Expose its channel bindings even
  // in presets without aliases, without changing the generated Core inventory.
  if(component?.id==='button')for(const source of appearancePaths){
   if(source.startsWith(SURFACE_MODEL_ROOT+'/'))appearanceBindings.push({slot:source.slice(SURFACE_MODEL_ROOT.length+1),source});
  }
  const bindingSources=new Set(appearanceBindings.map(binding=>binding.source));
  const compositionRoots=Object.values(recipe.composition??{}).map(path=>path.startsWith('view/')?`component/default/archetypes/${path}`:canonicalSemanticPath(path));
  const materialized=component?paths.filter(path=>{
   const [kind,,category,owner]=path.split('/');
   return (kind==='theme'||kind==='component')&&category===component.category&&owner===component.id;
  }):[];
  const tokenRefs:RecipeTokenReferences={
   foundations:[],effects:[],
   geometry:geometryPaths.filter(path=>recipe.geometry.some(owner=>within(path,`component/default/archetypes/${owner}`))),
   appearance:appearancePaths.filter(path=>bindingSources.has(path)||recipe.appearance.some(owner=>within(path,`theme/default/archetypes/${owner}`)||within(path,`theme/default/models/${owner}`))),
   composition:paths.filter(path=>compositionRoots.some(root=>within(path,root))),
   typography:typography.filter(row=>row.role===recipe.typography).map(row=>`typography/${row.id}`),
   materialized,
  };
  const concrete=new Set(materialized);
  const aliases=new Map<string,string>();
  if(component && component.id!=='button' && concrete.size){
   for(const binding of appearanceBindings){
    const path=canonicalSemanticPath(`theme/default/${component.category}/${component.id}/${binding.slot}`);
    if(!concrete.has(path))continue;
    // Value, placeholder and icon may share a source but have independent overrides.
    const part=component.id==='input'?binding.slot.split('/').find(key=>['container','value','placeholder','icon'].includes(key)):'';
    aliases.set(binding.source+'#'+part,path);
   }
  }
  const styles=projectStyles(recipe.styles,(ref,slot)=>{
   if(rows && ref.field){
    const row=rows[ref.token.slice('typography/'.length)];
    if(row)ref={...ref,token:'typography/'+row};
   }
   const group=groups.get(ref.token);
   // Optional typography roles may be disabled by the author.
   if(!group && ref.field)return;
   if(!group)throw new Error(`Unknown ${recipe.id} style token ${ref.token}`);
   tokenRefs[group].push(ref.token);
   if(!component)return ref;
   const owner=component.category+'/'+component.id;
   let candidate:string|undefined;
   if(group==='geometry'&&ref.token.startsWith('component/default/archetypes/')){
    const local=ref.token.slice('component/default/archetypes/'.length);
    if(component.geometryArchetypes.includes(local.split('/')[0]))
     candidate='component/default/'+owner+'/'+(component.flatGeometry?local.slice(local.indexOf('/')+1):local);
   }else if(component.id==='button'&&ref.token.startsWith(SURFACE_MODEL_ROOT+'/')){
    candidate='theme/default/'+owner+ref.token.slice(SURFACE_MODEL_ROOT.length);
   }else if(group==='appearance'){
    const part=component.id!=='input'?'':slot==='input'?'value':slot==='root'?(ref.token.endsWith('/foreground')?'value':'container'):slot;
    candidate=aliases.get(ref.token+'#'+part);
   }
   return candidate&&concrete.has(candidate)?{token:candidate}:ref;
  });
  for(const key of Object.keys(tokenRefs) as (keyof RecipeTokenReferences)[])tokenRefs[key]=unique(tokenRefs[key]);
  const owner=recipe.id as MaterialOwner;
  const record={...recipe,styles,tokenRefs,...(configMaterials && materialOwners.includes(owner)?{material:materialFacet(configMaterials,owner)}:{})};
  if(!component)return record;
  const enabled=config.components.enabled.includes(component.id);
  return {...record,contract:{
   id:component.id,category:component.category,enabled,
   materialization:enabled?config.components.materialization?.[component.id]??component.materialization:'none',
   appearanceContractVersion:COMPONENT_APPEARANCE_CONTRACT_VERSIONS[component.id as keyof typeof COMPONENT_APPEARANCE_CONTRACT_VERSIONS],
   geometryContractVersion:COMPONENT_GEOMETRY_CONTRACT_VERSIONS[component.id as keyof typeof COMPONENT_GEOMETRY_CONTRACT_VERSIONS],
   appearanceBindings,
  }};
 });
}
