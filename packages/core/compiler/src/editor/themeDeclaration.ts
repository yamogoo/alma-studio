import type {ClassicTheme} from '@alma-tokens/core-tokens/theme'
import {assertCurrentCore} from '@alma-tokens/tokens/recipe-facets'
import {assertSafeEditableConfig} from './importSafety'
import {readRegistry} from './dtcg/registry'
import {registryStylesheet} from './dtcg/css'
import {webFiles} from './dtcg/recipeCss'
import type {ThemeBuilderConfig} from './domain'

/** Replace the sparse declaration. The supplied project is always the parent. */
export function applyTheme(parent:ThemeBuilderConfig,source:ClassicTheme):ThemeBuilderConfig{
 assertCurrentCore(parent)
 assertSafeEditableConfig(source)
 const result={...parent,themeDefinition:structuredClone(source)}
 return result
}

/** Validate an isolated candidate including all mode graphs before one history write. */
export function reviewTheme(parent:ThemeBuilderConfig,source:ClassicTheme){
 const config=applyTheme(parent,source)
 const pins:Record<string,string>={}
 const registry=readRegistry(config,'oklch',{onThemeIdentity:(path,id)=>{pins[path]=id}})
 const options={prefix:source.prefix??'alma'}
 const css=source.recipes?.button?.length?webFiles(registry,options)['alma.css']:registryStylesheet(registry,options,'css')
 if(Object.keys(pins).length)config.themeIdentities=pins
 else delete config.themeIdentities
 const previous=readRegistry(parent)
 const before=new Map(previous.tokens.map(t=>[t.metadata.id,t]))
 const changed=registry.tokens.filter(t=>JSON.stringify(before.get(t.metadata.id))!==JSON.stringify(t)).map(t=>t.metadata.id)
 const next=new Set(registry.tokens.map(t=>t.metadata.id))
 for(const id of before.keys())if(!next.has(id))changed.push(id)
 const buttonChanged=JSON.stringify(parent.themeDefinition?.recipes?.button)!==JSON.stringify(source.recipes?.button)
 return {config,css,changed,buttonChanged,diagnostics:registry.diagnostics}
}
