import { build } from 'vite'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { initialize, readRegistry, webFiles } from '@alma-tokens/compiler'

const { config } = initialize({ revision: 51 })
const registry = readRegistry(config)
const { controlSurface, cardSurface } = registry.surfaceContracts
const files = webFiles(registry, { prefix: 'alma' }, {
  semantic: true, foundations: true, themes: true, recipes: true, components: true, compositionIntents: true,
})
const { output } = await build({ logLevel: 'error', build: { write: false, cssCodeSplit: false, rollupOptions: {
  input: 'tests/tree.fixture.ts', preserveEntrySignatures: 'strict',
  output: { format: 'iife', name: 'Paint', inlineDynamicImports: true },
} } })
const browser = await chromium.launch()
const page = await browser.newPage({ reducedMotion: 'reduce' })
page.setDefaultTimeout(2500)
const errors = []
page.on("pageerror", e => console.error(e))
page.on('pageerror', error => errors.push(error.message))
try {
  await page.setContent('<div id="app" style="width:774px"></div>')
  await page.addStyleTag({ content: output.find(f => f.fileName.endsWith('.css')).source })
  await page.addStyleTag({ content: [files['tokens.css'], files['themes.css'], files['components/button.css'],
    '*{animation:none!important;transition:none!important}'].join('\n') })
  await page.addScriptTag({ content: output.find(f => f.type === 'chunk').code })
  await page.evaluate(args => window.Paint.mount(...args), [controlSurface.intents, cardSurface.intents])
  const tree = page.getByRole('tree',{name:'Labels'})
  const filesTree = page.getByRole('tree',{name:'Files'})
  const row = (id, host=tree) => host.locator('[data-tree-value="'+id+'"]')
  const visual = (id,host) => row(id,host).locator(':scope > [data-tree-visual]')
  const shot = async name => {
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/'+name+'.png',fullPage:true})
  }
  const input = async (key,value) => page.evaluate(([key,value]) => {window.Paint[key].value=value},[key,value])
  const active = async id => assert.ok(await row(id).evaluate(el=>document.activeElement===el),id)
  const paint = (id,host) => visual(id,host).evaluate(el=>({
    color:getComputedStyle(el).color,fill:getComputedStyle(el).backgroundColor,
    intent:el.dataset.compositionIntent,source:el.style.getPropertyValue('--_card-default-bg'),
  }))
  const measure = (id,host) => visual(id,host).evaluate(el=>{
    const rect = node => node.getBoundingClientRect()
    const {x,width,height,right} = rect(el)
    const title = rect(el.querySelector('[data-tree-content]'))
    const tag = rect(el.querySelector('[data-count]'))
    const rtl = getComputedStyle(el).direction==='rtl'
    return {width,height,inset:rtl?right-title.right:title.x-x,edge:rtl?tag.x-x:right-tag.right}
  })
  await row('leaf').waitFor()
  await page.evaluate(()=>document.fonts.ready)
  console.log('Initial',await measure('leaf'),await measure('leaf',filesTree))
  await shot('initial')
  assert.equal(await tree.locator('[tabindex="0"]').count(),1)
  assert.equal(await row('leaf').getAttribute('tabindex'),'0')
  assert.equal(await row('leaf').getAttribute('aria-expanded'),null)
  assert.equal(await row('leaf').getAttribute('aria-selected'),'true')
  assert.equal(await row('leaf').getAttribute('aria-level'),'4')
  assert.equal(await row('leaf').getAttribute('aria-label'),'Control surface')
  assert.equal(await row('leaf').locator('[data-count]').innerText(),'0')
  assert.equal(await visual('end').locator('[data-count],[data-control]').count(),0)
  assert.equal(await row('disabled').getAttribute('tabindex'),'-1')
  const state = id=>visual(id).getAttribute('data-row-state')
  await visual('disabled').click()
  assert.equal(await state('disabled'),'disabled')
  assert.equal(await row('disabled').getAttribute('aria-selected'),'false')
  await visual('leaf').hover()
  assert.equal(await state('leaf'),'selected')
  await page.mouse.down()
  assert.equal(await state('leaf'),'pressed')
  assert.equal(await row('leaf').getAttribute('aria-selected'),'true')
  await page.mouse.up()
  assert.equal(await state('leaf'),'selected')
  const guide = id=>row(id).evaluate(el=>{
    const css=getComputedStyle(el,'::before')
    const line=getComputedStyle(el,'::after')
    return [css.insetInlineStart,css.width,css.height,line.width,css.pointerEvents]
  })
  assert.deepEqual(await guide('d1'),['14px','1px','16px','4px','none'])
  await input('guides',false)
  assert.equal(await row('d1').evaluate(el=>getComputedStyle(el,'::before').content),'none')
  await input('guides',true)
  const label = await measure('leaf')
  const file = await measure('leaf',filesTree)
  assert.equal(file.inset-label.inset,28)
  for(const dir of ['ltr','rtl']){
    await page.evaluate(dir=>document.documentElement.dir=dir,dir)
    for(const [density,step] of [['compact',16],['comfortable',24],['default',20]]){
      await input('density',density)
      const now=await measure('leaf')
      console.log(dir,density,now)
      assert.deepEqual(now,{...label,inset:3*step,height:28,edge:6})
      assert.deepEqual(await measure('leaf',filesTree),file)
      assert.equal((await measure('root')).width,now.width)
      assert.equal((await measure('d9')).edge,6)
      const forward=dir==='ltr'?'ArrowRight':'ArrowLeft'
      const back=dir==='ltr'?'ArrowLeft':'ArrowRight'
      await row('branch').focus()
      await page.keyboard.press(back)
      assert.equal(await row('branch').getAttribute('aria-expanded'),'false')
      assert.equal(await row('leaf').isVisible(),false)
      await page.keyboard.press(forward)
      await page.keyboard.press(forward)
      await active('inner')
      await page.keyboard.press(forward)
      await active('leaf')
      assert.equal(await visual('leaf').evaluate(el=>getComputedStyle(el).outlineStyle),'solid')
      assert.equal(await state('leaf'),'selected')
      assert.deepEqual(await guide('d1'),[step===16?'10px':'14px','1px','16px','4px','none'])
      await shot(dir+'-'+density)
    }
  }
  await input('open',false)
  await active('branch')
  assert.equal(await row('leaf').getAttribute('aria-selected'),'true')
  assert.equal(await row('leaf',filesTree).isVisible(),true)
  await page.keyboard.press('Enter')
  assert.equal(await row('leaf').isVisible(),true)
  await page.keyboard.press('ArrowUp')
  await active('first')
  await page.keyboard.press('ArrowDown')
  await active('branch')
  await page.keyboard.press('Home')
  await active('root')
  await page.keyboard.press('End')
  await active('end')
  await page.keyboard.press('c')
  await active('leaf')
  await page.keyboard.press('Enter')
  assert.equal(await page.evaluate(()=>window.Paint.activated.value),'leaf')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Space')
  assert.equal(await row('inner').getAttribute('aria-selected'),'true')
  assert.equal(await row('leaf',filesTree).getAttribute('aria-selected'),'true')
  const colors = async()=>Promise.all(['branch','inner','first'].map(id=>paint(id)))
  const before=await colors()
  await input('inverse',true)
  const after=await colors()
  assert.equal(after[0].intent,'inverse')
  assert.notEqual(after[0].color,before[0].color)
  assert.match(after[0].source,/recipe-inverse-color-itemsurface/)
  assert.deepEqual(after.slice(1),before.slice(1))
  await input('inverse',false)
  assert.deepEqual(await colors(),before)
  await visual('branch').locator('[data-tree-toggle]').click()
  assert.equal(await row('inner').isVisible(),false)
  assert.equal(await row('inner').getAttribute('aria-selected'),'true')
  await visual('branch').locator('[data-tree-toggle]').click()
  await visual('leaf').click()
  assert.equal(await row('leaf').getAttribute('aria-selected'),'true')
  await page.locator('#app').evaluate(el=>el.style.width='540px')
  const cap=await measure('d9')
  assert.equal(cap.edge,6)
  const padding = id => visual(id).evaluate(el=>parseFloat(getComputedStyle(el).paddingInlineStart))
  assert.equal(await padding('d8'),await padding('d9'))
  assert.equal(cap.inset,await padding('d9'))
  assert.equal((await measure('d8')).inset,cap.inset+28)
  assert.equal((await guide('d9'))[1],'0px')
  const long = visual('d9').locator('[data-tree-content] > *').first()
  assert.ok(await long.evaluate(el=>el.scrollWidth>el.clientWidth && getComputedStyle(el).textOverflow==='ellipsis'))
  assert.match(await row('d9').getAttribute('aria-label'),/depth 9/)
  await shot('narrow')
  assert.deepEqual(errors,[])
} catch(error) {
  if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/failed.png',fullPage:true})
  throw error
} finally { await browser.close() }
