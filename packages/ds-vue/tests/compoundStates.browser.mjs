import {build} from 'vite'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {initialize,readRegistry,webFiles} from '@alma-tokens/compiler'

const {config}=initialize({revision:51})
const rule=(id,keys,value)=>({id,when:{},condition:{all:keys.map(key=>({equals:[key,true]}))},set:{root:{borderRadius:value+'px'}}})
const Button=[rule('choice',['selected','hover'],13),rule('active',['selected','hover','pressed'],17)]
const Input=[rule('keyboard',['focusVisible','readOnly'],19)]
config.components.recipeOverrides={version:2,appearances:Object.fromEntries(Object.keys(config.axes.appearance).map(id=>[id,{Button,Input}]))}
const registry=readRegistry(config)
const {controlSurface,inputSurface}=registry.surfaceContracts
const files=webFiles(registry,{prefix:'alma'})
const {output}=await build({logLevel:'error',build:{write:false,cssCodeSplit:false,rollupOptions:{
  input:'tests/compoundStates.fixture.ts',preserveEntrySignatures:'strict',output:{format:'iife',name:'Compound',inlineDynamicImports:true}}}})
const browser=await chromium.launch()
const page=await browser.newPage({viewport:{width:720,height:460},reducedMotion:'reduce'})
page.setDefaultTimeout(7500)
const issues=[]
page.on('pageerror',error=>issues.push(error.message))
const update=patch=>page.evaluate(async patch=>{
  Object.assign(window.Compound.state,patch)
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(null))))
},patch)
const clicks=()=>page.evaluate(()=>window.Compound.state.clicks)
const paint=el=>el.evaluate(node=>{
  const style=getComputedStyle(node)
  return {radius:style.borderRadius,ring:style.outlineWidth,bg:style.backgroundColor,edge:style.borderTopColor,ink:style.color}
})
try{
  await page.setContent('<div id="app"></div>')
  await page.addStyleTag({content:output.find(f=>f.fileName.endsWith('.css')).source})
  await page.addStyleTag({content:[files['tokens.css'],files['themes.css'],files['components/button.css'],files['components/input.css'],
    files['overrides/button.css'],files['overrides/input.css'],'*{transition:none!important;animation:none!important}'].join('\n')})
  await page.addScriptTag({content:output.find(f=>f.type==='chunk').code})
  await page.evaluate(args=>window.Compound.mount(...args),[controlSurface.intents,inputSurface.intents])
  const host=page.locator('#app [data-theme]').first()
  const button=host.locator('.alma-button').first(),field=host.locator('.alma-input'),input=field.locator('input')
  const track=host.locator('.alma-switch__control'),thumb=host.locator('.alma-switch__thumb')
  const choice=host.getByRole('switch')
  for(const mode of registry.axes.appearance.contexts){
    await host.evaluate((node,mode)=>node.dataset.theme=mode,mode)
    await update({status:'invalid',disabled:false,readOnly:false,selected:true,checked:true})
    await page.locator('#before').focus()
    await page.keyboard.press('Tab')
    await button.hover()
    assert.equal((await paint(button)).radius,'13px')
    const before=await clicks()
    await page.keyboard.down('Space')
    assert.equal((await paint(button)).radius,'17px')
    assert.notEqual((await paint(button)).ring,'0px')
    await page.keyboard.up('Space')
    assert.equal(await clicks(),before+1)
    assert.equal((await paint(button)).radius,'13px')
    await page.mouse.down()
    await page.mouse.move(600,400)
    await page.mouse.up()
    assert.equal(await clicks(),before+1)
    await button.hover()
    await page.mouse.down()
    await update({disabled:true})
    await page.mouse.up()
    assert.equal(await clicks(),before+1)
    assert.notEqual((await paint(button)).radius,'17px')
    await update({disabled:false,selected:false})
    assert.notEqual((await paint(button)).radius,'13px')
    await input.focus()
    const invalid=await paint(field)
    const placeholder=()=>input.evaluate(node=>getComputedStyle(node,'::placeholder').color)
    const ink=await placeholder()
    for(const status of ['warning','info','success','none']){
      await update({status})
      assert.equal(await field.getAttribute('data-validation'),status)
      assert.equal(await input.evaluate(node=>document.activeElement===node),true)
      assert.equal(await placeholder(),ink)
      assert.notEqual((await paint(field)).ring,'0px')
      assert.notEqual(await input.getAttribute('aria-invalid'),'true')
    }
    assert.notEqual((await paint(field)).edge,invalid.edge)
    await update({readOnly:true})
    assert.equal((await paint(field)).radius,'19px')
    assert.equal(await input.isDisabled(),false)
    await track.hover()
    const offset=()=>thumb.evaluate(el=>el.getBoundingClientRect().x-el.parentElement.getBoundingClientRect().x)
    const checked=await offset()
    await update({disabled:true,status:'warning'})
    assert.equal(await choice.isChecked(),true)
    assert.equal(await offset(),checked)
    assert.equal(await field.getAttribute('data-validation'),'warning')
    await update({disabled:false})
    assert.equal(await choice.isChecked(),true)
    await update({checked:false})
    assert.notEqual(await offset(),checked)
    await update({checked:true})
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+mode+'.png'})
    console.log(mode,'Button, Input and Switch passed')
  }
  assert.deepEqual(issues,[])
}catch(error){
  if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/failure.png'})
  console.log(issues)
  throw error
}finally{await browser.close()}
