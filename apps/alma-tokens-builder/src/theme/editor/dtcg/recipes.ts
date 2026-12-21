import {materialDocument} from '../materials';
import {materialOwners} from '@alma-tokens/tokens/materials';
import {projectStyles} from '../recipeStyles';
import {COMPONENT_RECIPE_EXPORT_VERSION,type ComponentRecipeDocument,type ComponentRecipeRecord,type RecipeTokenReferences} from '../componentRecipes';
import type {ExportOptions,Registry,SourceToken} from './types';
import {matchesFacets,selectedRecipe} from './facets';

export const COMPONENT_RECIPES_FILE='recipes/components.json';
export const COMPONENT_RECIPES_EXTENSION='org.alma.component-recipes';

function registryReferences(recipe:ComponentRecipeRecord,tokens:readonly SourceToken[]):RecipeTokenReferences {
 const ids=new Set(tokens.map(token=>token.metadata.id));
 const refs=recipe.tokenRefs;
 const existing=(values:string[])=>values.filter(id=>ids.has(id));
 // The public registry expands each canonical typography row into property tokens.
 const typography=tokens.filter(token=>token.metadata.family==='typography'&&refs.typography.some(path=>token.metadata.sourcePath.startsWith(path+'/'))).map(token=>token.metadata.id);
 return {foundations:existing(refs.foundations),effects:existing(refs.effects),geometry:existing(refs.geometry),appearance:existing(refs.appearance),composition:existing(refs.composition),typography,materialized:existing(refs.materialized)};
}
function selectedRecipes(registry:Registry,options:ExportOptions){return (registry.componentRecipes??[]).filter(recipe=>selectedRecipe(recipe,options));}

export function recipeDependencyIds(registry:Registry,options:ExportOptions,available:SourceToken[]):string[]{
 const eligible=available.filter(token=>matchesFacets(token,options.excludedFacets,true));
 return [...new Set(selectedRecipes(registry,options).flatMap(recipe=>Object.values(registryReferences(recipe,eligible)).flat()))];
}

export function projectedRecipes(registry:Registry,options:ExportOptions,tokens:SourceToken[],canonical:boolean):ComponentRecipeRecord[] {
 const available=tokens.filter(token=>matchesFacets(token,options.excludedFacets,true));
 const rows=new Map(available.filter(token=>token.metadata.family==='typography').map(({metadata})=>[metadata.sourcePath,metadata.id]));
 const rowIds=new Set([...rows.keys()].map(path=>path.slice(0,path.lastIndexOf('/'))));
 const excluded=options.excludedFacets??{};
 const allowed=(axis:string,value:string)=>!excluded[axis as keyof typeof excluded]?.includes(value);
 return selectedRecipes(registry,options).map(recipe=>{
  const tokenRefs=registryReferences(recipe,available);
  if(canonical)tokenRefs.typography=recipe.tokenRefs.typography.filter(path=>rowIds.has(path));
  const ids=new Set(Object.values(tokenRefs).flat());
  const styles=projectStyles(recipe.styles,ref=>{
   if(!ref.field)return ids.has(ref.token)?ref:undefined;
   const id=rows.get(ref.token+'/'+ref.field);
   return id?(canonical?ref:{token:id}):undefined;
  },allowed);
  const contract=recipe.contract?{...recipe.contract,appearanceBindings:recipe.contract.appearanceBindings.filter(binding=>ids.has(binding.source))}:undefined;
  return {...recipe,styles,stateModel:styles.statePriority,tokenRefs,...contract?{contract}:{}};
 });
}

function materials(registry:Registry,recipes:ComponentRecipeRecord[]){
 const owners=materialOwners.filter(owner=>recipes.some(r=>r.id===owner));
 return registry.surfaceMaterials && owners.length?{surfaceMaterials:materialDocument(registry.surfaceMaterials,owners)}:{};
}

/** Translate only existing selected identities into the package's public vocabulary. */
export function publicComponentRecipes(registry:Registry,options:ExportOptions,tokens:SourceToken[],names:Map<string,string>):ComponentRecipeDocument|undefined {
 const recipes=projectedRecipes(registry,options,tokens,false);
 if(!recipes.length)return;
 const ids=[...new Set(recipes.flatMap(recipe=>Object.values(recipe.tokenRefs).flat()))].sort();
 return {schemaVersion:COMPONENT_RECIPE_EXPORT_VERSION,semanticCoreVersion:registry.coreVersion,...materials(registry,recipes),recipes,publicNames:Object.fromEntries(ids.map(id=>[id,names.get(id)!]))};
}

/** Standalone recipe exports retain the canonical typography-row identities. */
export function canonicalComponentRecipes(registry:Registry,options:ExportOptions,tokens:SourceToken[]):ComponentRecipeDocument {
 const recipes=projectedRecipes(registry,options,tokens,true);
 return {schemaVersion:COMPONENT_RECIPE_EXPORT_VERSION,semanticCoreVersion:registry.coreVersion,...materials(registry,recipes),recipes,...(registry.backgrounds?{backgrounds:registry.backgrounds}:{})};
}
