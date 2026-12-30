import type {ConcreteAppearanceBinding,ComponentDefinition, RecipeDefinition} from './tokenArchitecture'
import type {ControlDomain} from './componentStyles'
import type {RecipeStyles} from './recipeStyles'

/** Runtime input, supplied by the selected consumer. Never persisted in project data. */
export interface RecipeCatalog {
  components:ComponentDefinition[]
  recipes:RecipeDefinition[]
  controlStyles?:(id:string,domain?:ControlDomain)=>RecipeStyles
  surfaceStyles?:(intents:readonly string[],treatments:readonly string[],states:readonly string[],materials:string[])=>RecipeStyles
  materials?:boolean
  /** Optional links from each recipe to existing Core domains. */
  bindings?:Readonly<Record<string,{
    slots?:readonly ConcreteAppearanceBinding[]
    control?:'action'|'field'
    border?:'button'|'input'
    itemSurface?:boolean
    selectionIntent?:boolean
    selectedSource?:string
    interactiveSurface?:boolean
  }>>
}
