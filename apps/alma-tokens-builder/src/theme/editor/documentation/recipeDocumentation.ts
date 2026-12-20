import type { RecipeDefinition } from '../token-architecture';
import type { ReferenceDocumentation } from './types';

const union=(values:readonly string[])=>values.map(value=>JSON.stringify(value)).join(' | ');
const descriptions:Record<string,string>={Button:'Defines the semantic appearance, geometry and content relationships used to compose a button.',Input:'Defines input geometry and content relationships using Low prominence Surface colors for each interaction state.',Slider:'Defines the shared geometry and appearance of a slider, including track and thumb relationships.',Progressbar:'Defines the token relationships used to represent progress through a track and value surface.',SegmentedControl:'Defines the shared relationships used to compose segmented options and their separators.',Menu:'Defines the appearance and geometry relationships for composing menu content.',Select:'Defines the semantic relationships used to compose a selection control and its content.',Tree:'Defines the relationships used to compose hierarchical interactive items.',ColorPicker:'Defines the token relationships used to compose color selection controls.',SplitView:'Defines the view relationship and responsive arrangement for primary and secondary content.'};
export function recipeDocumentation(recipe:RecipeDefinition):ReferenceDocumentation {
  const rows=[
    {name:'Geometry',type:union(recipe.geometry),description:'Geometry archetypes referenced by this recipe.'},
    {name:'Appearance',type:union(recipe.appearance),description:'Appearance models and archetypes referenced by this recipe.'},
    ...(recipe.typography?[{name:'Typography',type:JSON.stringify(recipe.typography),description:'The typography role referenced by the recipe.'}]:[]),
    ...(recipe.anatomy.length?[{name:'Anatomy',type:union(recipe.anatomy),description:'Declared consumer anatomy.'}]:[]),
    ...(recipe.stateModel?.length?[{name:'State',type:union(recipe.stateModel),description:'Declared state model.'}]:[]),
    ...(recipe.aria?.role?[{name:'ARIA role',type:JSON.stringify(recipe.aria.role),description:'Semantic role declared by the recipe.'}]:[]),
    ...(recipe.aria?.properties?.length?[{name:'ARIA properties',type:union(recipe.aria.properties),description:'Accessibility properties declared by the recipe.'}]:[]),
    ...Object.entries(recipe.responsive??{}).map(([context,value])=>({name:context,type:JSON.stringify(value),description:'Responsive recipe relationship.'})),
  ].filter(row=>row.type.length);
  return {title:recipe.id,description:descriptions[recipe.id]??`${recipe.id} describes the consumer's declared token relationships.`,details:recipe.behavior,syntax:[`recipes/components.json · ${recipe.id}`],sections:[{column:'Facet',rows}]};
}
