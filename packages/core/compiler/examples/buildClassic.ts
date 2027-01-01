import {initialize,applyTheme,readRegistry,registryStylesheet} from '@alma-tokens/compiler'
import {classic} from './classic.ts'

const {config}=initialize({})
// Opt into the five independent paints on this project only.
config.themes.revision!.surfaces={controlSurface:{states:{focused:{independent:true}}}}
const project=applyTheme(config,classic)
const registry=readRegistry(project,'oklch',{includeRecipes:false})
console.log(registryStylesheet(registry,{prefix:'alma'},'css'))
