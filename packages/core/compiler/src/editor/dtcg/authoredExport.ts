import {assertCurrentCore} from '@alma-tokens/tokens/recipe-facets'
import type {ThemeBuilderConfig as Config} from '../domain'
import type {Document} from './types'
import {authoredContext,reviewAuthored,sourceContext,type AuthoringContext} from './authored'
import {exportAuthored as serialize,type AuthoringFormat} from './manualExport'
export * from './manualExport'

export function exportAuthored(document:Document,format:AuthoringFormat,context:AuthoringContext={}){
 return serialize(document,format,sourceContext(context))
}
export function projectTokenExport(config:Config,format:AuthoringFormat,mode=config.axes?.selection.appearance??''){
 assertCurrentCore(config)
 const {diagnostics}=reviewAuthored(config,config.authoredTokens??{})
 if(diagnostics.length)throw Error(diagnostics.join('\n'))
 return exportAuthored(config.authoredTokens??{},format,authoredContext(config,mode))
}
