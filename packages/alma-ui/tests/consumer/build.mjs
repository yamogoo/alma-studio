// Run this file only in the unpacked test project. Every import must resolve there.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,realpathSync} from 'node:fs'
import {join,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import {build} from 'vite'
import vue from '@vitejs/plugin-vue'
import {initialize,readRegistry,webFiles,latestCoreRevision} from '@alma-tokens/compiler'
import {tokenRegistry} from '@alma-tokens/compiler/tokens'

const connected=process.argv.includes('--connected')
for(const id of ['vue',...connected?['@alma-tokens/alma-ui']:[],'@alma-tokens/compiler','@alma-tokens/compiler/tokens']){
  assert.ok(realpathSync(fileURLToPath(import.meta.resolve(id))).startsWith(realpathSync(process.cwd())+sep))
}
const {config}=initialize({})
const registry=readRegistry(config)
const {controlSurface,inputSurface}=registry.surfaceContracts
writeFileSync('policy.json',JSON.stringify({revision:latestCoreRevision,intents:controlSurface.intents,inputIntents:inputSurface.intents}))
const portable=webFiles(tokenRegistry(config),{prefix:'alma'})
writeFileSync('portable.css',[portable['tokens.css'],portable['themes.css']].join('\n'))
if(!connected){
  assert.throws(()=>import.meta.resolve('@alma-tokens/alma-ui'))
  const result=await build({configFile:false,logLevel:'error',build:{
    cssCodeSplit:false,rollupOptions:{input:'standalone.mjs',output:{format:'iife',entryFileNames:'app.js',assetFileNames:'[name][extname]'}}}})
  for(const entry of result.output)if(entry.type==='chunk')
    assert.ok(!Object.keys(entry.modules).some(path=>path.includes('/alma-ui/')))
  process.exit(0)
}
const complete=webFiles(registry,{prefix:'alma'})
// Dialog is a composition. Its bindings live in the connected theme sheets.
const css=[complete['tokens.css'],complete['themes.css']]
for(const component of ['button','input','select']){
  const sheet=complete['components/'+component+'.css']
  assert.ok(sheet,component)
  css.push(sheet,complete['overrides/'+component+'.css'])
}
assert.ok(css[0]&&css[1])
const custom=process.env.CARD_PROJECT?JSON.parse(readFileSync(process.env.CARD_PROJECT+'.consumer','utf8')):null
writeFileSync('card.json',JSON.stringify(custom?.policy??null))
if(custom)css.push(custom.css)
writeFileSync('theme.css',css.filter(Boolean).join('\n'))
const result=await build({configFile:false,plugins:[vue()],logLevel:'error',build:{
  cssCodeSplit:false,rollupOptions:{input:'application.mjs',
    output:{format:'iife',inlineDynamicImports:true,entryFileNames:'app.js',assetFileNames:'[name][extname]'}},
}})
const modules=result.output.filter(entry=>entry.type==='chunk').flatMap(entry=>
  Object.entries(entry.modules).filter(([,info])=>info.renderedLength).map(([id])=>id))
assert.ok(modules.some(name=>name.includes('Button.vue')))
assert.ok(modules.some(name=>name.includes('shield.')))
assert.ok(!modules.some(name=>name.includes('alarm-clock.')))
assert.doesNotMatch(modules.join('\n'),/\/apps\/|\/react-dom\/|\/shadcn\/|storybook|\/editor\/design\//)
const code=readFileSync(join('dist','app.js'),'utf8')
assert.doesNotMatch(code,/alma\.design-evidence|alma-tokens-builder|figma\.com\/design/)
console.log('Packed Vue build',modules.length,'rendered modules')
