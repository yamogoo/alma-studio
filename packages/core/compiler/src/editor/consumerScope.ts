import {assertCurrentCore} from '@alma-tokens/tokens/recipe-facets'
import {controlRoot} from './controlSlots'
import {geometryRoot} from './themeFacets'
import type {ThemeBuilderConfig} from './domain'

/** An omitted consumer scope is always the historical, connected contract. */
export function disconnected(config:ThemeBuilderConfig){
 const {components,themes,composition}=config
 if(components.consumerScope===undefined)return false
 if(components.consumerScope!=='disconnected'||themes.revision?.version!==52)
   throw Error('Disconnected component consumers require Core 52')
 const consumers=[
   ...components.enabled,
   ...Object.keys(components.recipeOverrides?.appearances??{}),
   ...Object.keys(composition?.mappings??{}),
   ...Object.keys(composition?.themes??{}),
   ...config.products.map(product=>product.id),
 ]
 if(consumers.length)throw Error('Disconnected scope has active consumers · '+consumers.join(', '))
 return true
}

export function withoutPreset(config:ThemeBuilderConfig){
 return disconnected(config)&&config.themes.aliases.length===0
}

/** Prepare an export view only. Never persist this projection over the user's project. */
export function tokenInputs(config: ThemeBuilderConfig): ThemeBuilderConfig {
  assertCurrentCore(config)
  // A contradictory saved scope is an error, even for token-only operations.
  disconnected(config)
  const {components, composition, themes} = config
  const revision = themes.revision!
  // Classic still reads input slots to resolve InputSurface. Concrete Button
  // and composition slots are supplied by the attached consumer instead.
  const keep = (id: string) => !id.startsWith(controlRoot) && !id.startsWith('theme/default/composed/')
  const appearanceBindings = revision.appearanceBindings && Object.fromEntries(
    Object.entries(revision.appearanceBindings).map(([id, patches]) =>
      [id, Object.fromEntries(Object.entries(patches).filter(([path]) => keep(path)))])
  )
  return {
    ...config,
    products: [],
    components: {
      consumerScope: 'disconnected',
      enabled: [],
      overrides: components.overrides.filter(row => row.id.startsWith(geometryRoot)),
      dimensions: components.dimensions,
      variants: components.variants,
      card: components.card,
    },
    composition: composition && {...composition, mappings: {}, themes: {}},
    themes: {
      ...themes,
      default: themes.default && {...themes.default, bindings: themes.default.bindings?.filter(row => keep(row.id))},
      componentOverrides: themes.componentOverrides?.filter(row => keep(row.id)),
      revision: {...revision, appearanceBindings, convertedSlots: revision.convertedSlots?.filter(keep)},
    },
  }
}
