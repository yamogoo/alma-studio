import {appearanceReference,canonicalSemanticPath} from '../semantic-path';
import type {ResolvedAlias,ThemeBuilderConfig,TypographyRow} from './domain';
import {appearancePath,COMPONENT_APPEARANCE_CONTRACT_VERSIONS,COMPONENT_GEOMETRY_CONTRACT_VERSIONS,CONCRETE_COMPONENTS,concreteAppearanceSlots,RECIPES,type ComponentDefinition,type ComponentToken,type ConcreteAppearanceBinding,type ConcreteMaterialization,type RecipeDefinition} from './token-architecture';

export const COMPONENT_RECIPE_EXPORT_VERSION=1;
export interface RecipeTokenReferences {
 geometry:string[];
 appearance:string[];
 composition:string[];
 typography:string[];
 materialized:string[];
}
export interface ComponentRecipeRecord extends RecipeDefinition {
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
 schemaVersion:typeof COMPONENT_RECIPE_EXPORT_VERSION;
 semanticCoreVersion:number;
 recipes:ComponentRecipeRecord[];
 publicNames?:Record<string,string>;
}
const within=(path:string,root:string)=>path===root||path.startsWith(root+'/');
const unique=(paths:string[])=>[...new Set(paths)].sort();

/** Recipes exist independently of optional concrete aliases. References come from the generated inventory. */
export function componentRecipeRecords(config:ThemeBuilderConfig,geometry:ComponentToken[],appearance:ResolvedAlias[],compositions:ComponentToken[],typography:TypographyRow[]):ComponentRecipeRecord[]{
 const geometryPaths=geometry.map(token=>token.id),appearancePaths=appearance.map(appearancePath);
 const paths=[...geometryPaths,...appearancePaths,...compositions.map(token=>token.id)];
 return RECIPES.map(recipe=>{
  const component=CONCRETE_COMPONENTS.find(definition=>definition.recipe===recipe.id);
  const appearanceBindings=component?concreteAppearanceSlots(component.id).map(binding=>({...binding,source:appearanceReference(binding.source)})):[];
  const bindingSources=new Set(appearanceBindings.map(binding=>binding.source));
  const compositionRoots=Object.values(recipe.composition??{}).map(path=>path.startsWith('view/')?`component/default/archetypes/${path}`:canonicalSemanticPath(path));
  const materialized=component?paths.filter(path=>{
   const [kind,,category,owner]=path.split('/');
   return (kind==='theme'||kind==='component')&&category===component.category&&owner===component.id;
  }):[];
  const tokenRefs:RecipeTokenReferences={
   geometry:unique(geometryPaths.filter(path=>recipe.geometry.some(owner=>within(path,`component/default/archetypes/${owner}`)))),
   appearance:unique(appearancePaths.filter(path=>bindingSources.has(path)||recipe.appearance.some(owner=>within(path,`theme/default/archetypes/${owner}`)||within(path,`theme/default/models/${owner}`)))),
   composition:unique(paths.filter(path=>compositionRoots.some(root=>within(path,root)))),
   typography:unique(typography.filter(row=>row.role===recipe.typography).map(row=>`typography/${row.id}`)),
   materialized:unique(materialized),
  };
  if(!component)return {...recipe,tokenRefs};
  const enabled=config.components.enabled.includes(component.id);
  return {...recipe,tokenRefs,contract:{
   id:component.id,category:component.category,enabled,
   materialization:enabled?config.components.materialization?.[component.id]??component.materialization:'none',
   appearanceContractVersion:COMPONENT_APPEARANCE_CONTRACT_VERSIONS[component.id as keyof typeof COMPONENT_APPEARANCE_CONTRACT_VERSIONS],
   geometryContractVersion:COMPONENT_GEOMETRY_CONTRACT_VERSIONS[component.id as keyof typeof COMPONENT_GEOMETRY_CONTRACT_VERSIONS],
   appearanceBindings,
  }};
 });
}
