import {
  compileAuthoredWeb, defineConfig, defineTheme, initialize, makeAuthoredToken,
  readRegistry, registryStylesheet, setCalculationPattern, withWebProfile,
  type Calculation, type CalculationPattern,
} from '@alma-tokens/compiler'

const modules = defineConfig({ modules: { functions: [] } }).modules
const px = (value: number) => ({ unit: 'px' as const, value })
const ref = (token: string) => ({ token })
const call = (id: string, ...args: Calculation[]): Calculation => ({ op: 'alma.' + id, version: 1, args })
const rule: CalculationPattern = {
  id: 'cap', name: 'Control radius', result: 'borderRadius',
  parameters: [{ id: 'height', name: 'Height', kind: 'dimension' }],
  body: call('min', call('multiply', { parameter: 'height' }, 0.5), px(16)),
}
const size = (id: string, value: number) =>
  makeAuthoredToken({ id, semanticType: 'dimension', layer: 'primitive' }, px(value))
const radius = (id: string, source: string) =>
  makeAuthoredToken({ id, semanticType: 'borderRadius', layer: 'semantic' },
    { pattern: rule.id, arguments: { height: ref(source) } })

const document = withWebProfile(setCalculationPattern({
  small: size('sm', 24), large: size('lg', 40),
  radius: { small: radius('r-sm', 'sm'), large: radius('r-lg', 'lg') },
}, rule.id, rule), { mode: 'hybrid', runtimeTokens: ['sm', 'lg'], name: 'kebab' })

const standalone = compileAuthoredWeb(document, undefined, modules)
if (standalone.manifest.find(row => row.id === 'r-sm')?.live !== true) throw Error('Missing live input')

const { config } = initialize({starter:'empty', platformEnabled:false})
config.authoredTokens = document
config.themeDefinition = defineTheme({
  calculations: {
    'layout.inset': {id:'inset', kind:'dimension', value:call('divide', ref('lg'), 2)},
  },
})
const registry = readRegistry(config, 'oklch', {...modules,includeRecipes:false})
console.log(registryStylesheet(registry, {prefix:'app'}, 'css'))
