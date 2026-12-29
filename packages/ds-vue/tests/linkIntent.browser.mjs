import assert from 'node:assert/strict'
import {build} from 'vite'
import {chromium} from 'playwright'
import {initialize,readRegistry,webFiles,prepareRegistry,resolvePackage,intentDefinitions,availableSurface} from '@alma-tokens/compiler'
const {config}=initialize({revision:51})
const ctrl='controlSurface'
const optional='action-link'
assert.equal(config.themes.default.meta.color[optional],undefined)
const defaults=config.themes.surfaceBases.defaults
assert.equal(defaults['theme/default/models/surface/intent/'+optional],'theme/default/meta/color/action')
const active=availableSurface(config,ctrl).active
assert.ok(!active.includes(optional))
const link=intentDefinitions(config,ctrl).find(i=>i.name===optional)
config.themes.revision.surfaces={controlSurface:{intents:[...active,optional]}}
const {output}=await build({logLevel:'error',build:{write:false,cssCodeSplit:false,rollupOptions:{
  input:'tests/linkIntent.fixture.ts',preserveEntrySignatures:'strict',
  output:{format:'iife',name:'LinkSample',inlineDynamicImports:true}}}})
const browser=await chromium.launch()
try{
 const page=await browser.newPage({reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.setContent('<div id="app"></div>')
 await page.addStyleTag({content:output.find(f=>f.fileName.endsWith('.css')).source})
 const sheet=await page.addStyleTag({content:'*{}'})
 await page.addScriptTag({content:output.find(f=>f.type==='chunk').code})
 await page.evaluate(intents=>window.LinkSample.mount(intents),[...active,optional])
 const host=page.locator('#app [data-theme]').first()
 const opts={prefix:'alma'}
 async function measure(label,src){
   const saved=JSON.stringify(src)
   const reopened=initialize({draft:{version:2,config:JSON.parse(saved)}}).config
   const registry=readRegistry(reopened)
   const web=webFiles(registry,opts)
   const prepared=prepareRegistry(registry,opts)
   const css=web['tokens.css']+web['themes.css']+web['components/button.css']+'*{transition:none!important;animation:none!important}'
   assert.ok(css.includes('--alma-color-controlsurface-action-link-outline-default-fg'))
   await sheet.evaluate((s,css)=>{s.textContent=css},css)
   const observations={}
   for(const appearance of registry.axes.appearance.contexts){
     const doc=resolvePackage(prepared,{appearance})
     const value=doc.alma.color.controlsurface[optional].outline.default.fg.$value
     const role=src.themes.extended.archetypes?.controlSurface?.[0]?.roleRef??'action'
     assert.ok(value.components.every(channel=>channel.$ref.startsWith('#/alma/color/role/'+role+'/')))
     observations[appearance]=await host.evaluate((el,mode)=>{
       el.dataset.theme=mode
       const ink=selector=>getComputedStyle(el.querySelector(selector)).color
       const swatch=document.createElement('span')
       el.append(swatch)
       swatch.style.color='var(--alma-color-controlsurface-action-link-outline-default-fg)'
       const token=getComputedStyle(swatch).color
       swatch.style.color='var(--alma-color-text-accent-fg)'
       const accent=getComputedStyle(swatch).color
       swatch.remove()
       return {token,accent,link:ink('a'),optional:ink('button[data-button-intent="action-link"]'),action:ink('button[data-button-intent="action"]')}
     },appearance)
   }
   console.log(label,JSON.stringify(observations))
   assert.equal(JSON.stringify(src),saved)
   return observations
 }
 function edit(role,hex){config.colors.sources.find(s=>s.id===role).hex=hex}
 const before=structuredClone(config)
 const original=await measure('original',config)
 edit('action','#716C80')
 const shared=await measure('shared',config)
 config.themes.extended.archetypes={controlSurface:[{operation:'override',id:link.id,roleRef:'info'}]}
 const detached=await measure('detached',config)
 edit('action','#007AFF')
 const upstream=await measure('upstream',config)
 edit('info','#716C80')
 const local=await measure('independent',config)
 edit('accent','#007AFF')
 const accent=await measure('accent',config)
 assert.deepEqual(await measure('reset',before),original)
 for(const mode in original){
   assert.notEqual(shared[mode].optional,original[mode].optional)
   assert.equal(detached[mode].optional,upstream[mode].optional)
   assert.notEqual(local[mode].optional,upstream[mode].optional)
   assert.equal(local[mode].action,upstream[mode].action)
   for(const series of [original,shared,detached,upstream,local,accent]){
     assert.equal(series[mode].token,series[mode].optional)
     assert.equal(series[mode].accent,series[mode].link)
     if(series!==accent)assert.equal(series[mode].link,original[mode].link)
   }
   assert.equal(accent[mode].optional,local[mode].optional)
   assert.notEqual(accent[mode].link,local[mode].link,'Link follows Accent in '+mode)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
