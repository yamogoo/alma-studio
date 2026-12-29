import type {ThemeBuilderConfig} from './domain'

/** An omitted consumer scope is always the historical, connected contract. */
export function disconnected(config:ThemeBuilderConfig){
 const {components,themes,composition}=config
 if(components.consumerScope===undefined)return false
 if(components.consumerScope!=='disconnected'||themes.revision?.version!==51)
   throw Error('Disconnected component consumers require Core 51')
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
