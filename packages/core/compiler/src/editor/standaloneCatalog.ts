import type {RecipeCatalog} from './recipeCatalog'

/** The standalone compiler accepts token inputs only. No library is registered. */
export function starterCatalog(_archetypes:readonly string[]):RecipeCatalog {
  return {components:[],recipes:[]}
}
