import {COMPONENT_RECIPE_EXPORT_VERSION,type ComponentRecipeDocument,type ComponentRecipeRecord,type RecipeTokenReferences} from '../component-recipes';
import {LAYERS,type ExportOptions,type Registry,type SourceToken} from './types';

export const COMPONENT_RECIPES_FILE='recipes/components.json';
export const COMPONENT_RECIPES_EXTENSION='org.alma.component-recipes';

function registryReferences(recipe:ComponentRecipeRecord,tokens:readonly SourceToken[]):RecipeTokenReferences {
 const ids=new Set(tokens.map(token=>token.metadata.id));
 const refs=recipe.tokenRefs;
 const existing=(values:string[])=>values.filter(id=>ids.has(id));
 // The public registry expands each canonical typography row into property tokens.
 const typography=tokens.filter(token=>token.metadata.family==='typography'&&refs.typography.some(path=>token.metadata.sourcePath.startsWith(path+'/'))).map(token=>token.metadata.id);
 return {geometry:existing(refs.geometry),appearance:existing(refs.appearance),composition:existing(refs.composition),typography,materialized:existing(refs.materialized)};
}
function includeRecipes(registry:Registry,options:ExportOptions){return (options.layers??LAYERS).includes('component')&&!!registry.componentRecipes?.length;}

export function recipeDependencyIds(registry:Registry,options:ExportOptions,available:SourceToken[]):string[]{
 if(!includeRecipes(registry,options))return [];
 return [...new Set(registry.componentRecipes!.flatMap(recipe=>Object.values(registryReferences(recipe,available)).flat()))];
}

/** Translate only existing selected identities into the package's public vocabulary. */
export function publicComponentRecipes(registry:Registry,options:ExportOptions,tokens:SourceToken[],names:Map<string,string>):ComponentRecipeDocument|undefined {
 if(!includeRecipes(registry,options))return;
 const recipes=registry.componentRecipes!.map(recipe=>({...recipe,tokenRefs:registryReferences(recipe,tokens)}));
 const ids=[...new Set(recipes.flatMap(recipe=>Object.values(recipe.tokenRefs).flat()))].sort();
 return {schemaVersion:COMPONENT_RECIPE_EXPORT_VERSION,semanticCoreVersion:registry.coreVersion,recipes,publicNames:Object.fromEntries(ids.map(id=>[id,names.get(id)!]))};
}
