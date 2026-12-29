import {build} from 'vite'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {initialize,readRegistry,webFiles} from '@alma-tokens/compiler'

const registry=readRegistry(initialize({revision:51}).config)
const {controlSurface,cardSurface}=registry.surfaceContracts
const files=webFiles(registry,{prefix:'alma'},{semantic:true,foundations:true,themes:true,recipes:true,components:true})
const {output}=await build({logLevel:'error',build:{write:false,cssCodeSplit:false,rollupOptions:{
  input:'tests/compoundRows.fixture.ts',preserveEntrySignatures:'strict',output:{format:'iife',name:'Rows',inlineDynamicImports:true}}}})
const browser=await chromium.launch()
const page=await browser.newPage({viewport:{width:720,height:560},reducedMotion:'reduce'})
page.setDefaultTimeout(7500)
const errors=[]
page.on('pageerror',error=>errors.push(error.message))
const button=name=>page.getByRole('button',{name,exact:true})
const paint=el=>el.evaluate(n=>{
  const style=getComputedStyle(n)
  return [style.color,style.backgroundColor,style.borderTopColor]
})
try{
  await page.setContent('<div id="app"></div>')
  await page.addStyleTag({content:output.find(f=>f.fileName.endsWith('.css')).source})
  await page.addStyleTag({content:[files['tokens.css'],files['themes.css'],files['components/button.css'],
    '*{animation:none!important;transition:none!important}[role=treeitem]{padding:10px}'].join('\n')})
  await page.addScriptTag({content:output.find(f=>f.type==='chunk').code})
  await page.evaluate(args=>window.Rows.mount(...args),[controlSurface.intents,cardSurface.intents])
  const host=page.locator('#app [data-theme]').first()
  for(const mode of registry.axes.appearance.contexts){
    await host.evaluate((node,mode)=>node.dataset.theme=mode,mode)
    await page.mouse.move(1,1)
    const parent=button('Parent'),child=button('Child'),sibling=button('Sibling')
    await child.waitFor()
    const description=page.locator('[data-slot=card-description]')
    const low=await description.evaluate(el=>{
      const probe=document.createElement('span')
      probe.style.color='var(--alma-color-cardsurface-neutral-solid-default-fg-low)'
      el.appendChild(probe)
      const ink=getComputedStyle(probe).color
      probe.remove()
      return ink
    })
    const baseline=await Promise.all([parent,sibling,description].map(paint))
    assert.equal(baseline[2][0],low)
    await parent.focus()
    await page.keyboard.press('Tab')
    await child.hover()
    assert.equal(await child.getAttribute('aria-pressed'),'true')
    assert.ok(await child.evaluate(el=>el.matches(':hover:focus-visible')&&getComputedStyle(el).outlineWidth!=='0px'))
    const check=child.locator('.alma-menu-item__trailing')
    assert.ok(await check.isVisible())
    assert.deepEqual(await Promise.all([parent,sibling,description].map(paint)),baseline)
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+mode+'.png'})
    const actions=()=>page.evaluate(()=>[window.Rows.actions.value,window.Rows.activations.value,window.Rows.expanded.value])
    const [before]=await actions()
    const nested=button('Nested action')
    await nested.click()
    await nested.press('Enter')
    assert.deepEqual(await actions(),[before+2,0,true])
    assert.equal(await child.getAttribute('aria-pressed'),'true')
    assert.ok(await check.isVisible())
    assert.deepEqual(await Promise.all([parent,sibling,description].map(paint)),baseline)
    await child.press('ArrowLeft')
    await child.waitFor({state:'detached'})
    assert.equal(await parent.evaluate(el=>document.activeElement===el),true)
    await parent.press('Enter')
    await child.waitFor()
    assert.deepEqual(await actions(),[before+2,0,true])
    console.log(mode,'isolated tree with registered rows, nested control and Card description passed')
  }
  assert.deepEqual(errors,[])
}catch(error){
  if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/failure.png'})
  console.log(errors)
  throw error
}finally{await browser.close()}
