import assert from 'node:assert/strict'
import { build, runnerImport } from 'vite'
import { chromium } from 'playwright'
import { initialize, readRegistry, webFiles } from '@alma-tokens/compiler'

function compile(hex) {
  const {config} = initialize({revision:47})
  if (hex) config.colors.sources.find(source => source.id==='action').hex=hex
  const registry = readRegistry(config)
  assert.equal(registry.coreVersion,47)
  const files = webFiles(registry,{prefix:'alma'},{semantic:true,foundations:true,themes:true,colorMode:'runtime'},config.colors)
  return {manifest:JSON.parse(files['colors.manifest.json']),css:files['tokens.css']+'\n'+files['themes.css']}
}
const hex='#716C80'
const initial=compile()
const fresh=compile(hex)
const {output}=await build({
  logLevel:'error',
  build:{write:false,cssCodeSplit:false,rollupOptions:{input:'tests/seedRuntime.fixture.ts',
    output:{ format:'iife',inlineDynamicImports:true }}},
})

async function open({css}){
  const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:1100,height:1500}})
  page.on('pageerror',e=>{throw e})
  await page.setContent('<div id="app"></div>')
  await page.addStyleTag({content:output.find(f=>f.fileName.endsWith('.css')).source})
  await page.addScriptTag({content:output.find(f=>f.type==='chunk').code})
  await page.addStyleTag({content:css+'\n* {transition:none!important;animation:none!important}'})
  await page.evaluate(css=>window.bind(css),css)
  return page
}
const read = (page, id) => page.locator('#'+id).evaluate(root=>{
  const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
  // Compare rendered sRGB bytes including alpha. CSS can serialize the same stop
  // as rgb() or oklch(). Read opaque RGB separately to avoid premultiplication.
  const bytes=color=>{
    if(!CSS.supports('color',color)) throw Error('Missing color '+color)
    const sample=value=>{
      ctx.clearRect(0,0,1,1)
      ctx.fillStyle=value
      ctx.fillRect(0,0,1,1)
      return [...ctx.getImageData(0,0,1,1).data]
    }
    const alpha=sample(color)[3]
    const rgb=alpha?sample('rgb(from '+color+' r g b / 1)').slice(0,3):[0,0,0]
    return '#'+[...rgb,alpha].map(n=>n.toString(16).padStart(2,'0')).join('')
  }
  const result={}
  for(const [name,selector] of Object.entries({
    button:':scope > button',input:':scope > .alma-input',card:':scope > .alma-card:not([data-region])',
    panel:'[data-region=Panel]',item:'[data-list-row]',home:'[data-list-row] button',
    busy:':scope > button:disabled',unavailable:':scope > .alma-input[data-disabled]',
  })){
    const el=root.querySelector(selector)
    if(!el)throw Error(selector)
    const style=getComputedStyle(el)
    const text=el.querySelector('input')??el
    result[name]={bg:bytes(style.backgroundColor),fg:bytes(getComputedStyle(text).color),
      border:bytes(style.borderTopColor),stroke:style.borderTopWidth,opacity:style.opacity,
      focus:style.outlineStyle==='none'?null:bytes(style.outlineColor),shadow:style.boxShadow.replace(/oklch[(][^)]+[)]|rgba?[(][^)]+[)]/g,bytes)}
  }
  return result
})
async function states(page,mode){
  const root=page.locator('#'+mode)
  const button=root.locator(':scope > button').first()
  const field=root.locator(':scope > .alma-input input').first()
  const idle=async()=>{
    await page.mouse.move(1099,1499)
    await page.evaluate(()=>document.activeElement.blur())
  }
  await idle()
  const result={base:await read(page,mode)}
  for(const [name,el] of [['button',button],['input',field]]){
    await el.hover()
    result[name+'Hover']=(await read(page,mode))[name]
    await page.mouse.down()
    result[name+'Pressed']=(await read(page,mode))[name]
    await page.mouse.move(1099,1499)
    await page.mouse.up()
    await idle()
    await page.keyboard.press('Tab')
    await el.focus()
    result[name+'Focus']=(await read(page,mode))[name]
    await idle()
  }
  return result
}
// Load the canonical validator on the test host only. Keep the compiler out of
// the consumer bundle. Inputs here are the rendered channels, including alpha.
const {module:{createContrastEvaluator}}=await runnerImport('../core/compiler/src/editor/contrast.ts',{configFile:false})
function contrast(mode, samples){
  const backdrop=mode==='light'?'#ffffff':'#000000'
  const pairs=[]
  for(const [id,row] of Object.entries({...samples.base,...samples})){
    if(id==='base')continue
    const parent=id==='item'?samples.base.panel.bg:id==='home'?samples.base.item.bg:backdrop
    pairs.push({id:id+'.text',kind:'text',foreground:row.fg,background:row.bg,backdrop:parent,
      inactive:['busy','unavailable'].includes(id)})
    if(row.stroke!=='0px'&&!['busy','unavailable'].includes(id))
      pairs.push({id:id+'.border',kind:'nonText',foreground:row.border,background:parent,backdrop:id==='home'?samples.base.panel.bg:backdrop})
    if(row.focus)pairs.push({id:id+'.ring',kind:'nonText',foreground:row.focus,background:parent})
  }
  const backdrops={[samples.base.panel.bg]:backdrop,[samples.base.item.bg]:samples.base.panel.bg}
  const results=createContrastEvaluator({theme:[],colors:[],foundations:[],opacity:[]},{pairs,backdrops},'AA')()
    .filter(row=>row.mode===mode)
  assert.equal(results.length,pairs.length)
  assert.ok(results.every(r=>r.status!=='unchecked'))
  return Object.fromEntries(results.map(r=>[r.id,[r.status,r.ratio?.toFixed(2)]]))
}
const browser=await chromium.launch()
try{
  const page=await open(initial)
  const before=await read(page,'light')
  const manifest=initial.manifest
  assert.equal(manifest.roles.neutral.seedId,manifest.roles.action.seedId)
  assert.notEqual(manifest.roles.accent.seedId,manifest.roles.action.seedId)
  const metrics=await page.evaluate(({manifest,hex})=>{
    const root=document.getElementById('light')
    const observer=new MutationObserver(()=>{})
    observer.observe(root,{attributeFilter:['style']})
    window.live=window.start(manifest)
    const events=[]
    live.subscribe(ids=>events.push(ids))
    const start=performance.now()
    live.setSeed('action',hex)
    const elapsed=performance.now()-start
    const writes=observer.takeRecords().length
    live.setSeed('action',hex)
    const repeated=observer.takeRecords().length
    observer.disconnect()
    return {elapsed,writes,repeated,events,rebuilt:window.rebuild(hex)}
  },{manifest,hex})
  console.log('shared seed',metrics)
  assert.deepEqual(metrics.events,[['action','neutral']])
  assert.equal(manifest.choices.length,8)
  assert.equal(metrics.writes,60+manifest.choices.length)
  assert.equal(metrics.repeated,0)
  assert.deepEqual(metrics.rebuilt,Array(2).fill(['var(--alma-color-palette-ocean-500)',hex]))
  for(const id of ['action','neutral']){
    const scale=await page.evaluate(id=>live.getScale(id),id)
    for(const {step,hex:generated,alphaByte} of fresh.manifest.roles[id].stops){
      assert.equal(scale.solid[step],generated)
      assert.equal(scale.alpha[step],hex+alphaByte.toString(16).padStart(2,'0').toUpperCase())
    }
  }
  const other=await open(fresh)
  for(const mode of ['light','dark']){
    const updated=await states(page,mode)
    const rebuilt=await states(other,mode)
    assert.deepEqual(updated,rebuilt)
    for(const id of ['input','button']){
      assert.notEqual(updated[id+'Hover'].bg,updated.base[id].bg)
      assert.ok(updated[id+'Focus'].focus)
    }
    if(mode==='light')for(const id of ['button','input','card','panel','item','home'])
      assert.notEqual(updated.base[id].bg,before[id].bg,id)
    const checks=contrast(mode,updated)
    assert.deepEqual(checks,contrast(mode,rebuilt))
    for(const id of ['button','input']){
      assert.equal(checks[id+'.text'][0],'pass')
      assert.equal(checks[id+'Focus.ring'][0],'pass')
    }
    console.log(mode,checks)
    const empty = other.locator('#'+mode+' > .alma-input input').first()
    await empty.fill('')
    assert.equal(await empty.inputValue(),'')
    assert.equal(await empty.getAttribute('placeholder'),null)
    const sample = await states(other,mode)
    const backdrop = mode==='light'?'#ffffff':'#000000'
    for(const [state,row] of Object.entries({rest:sample.base.input,hover:sample.inputHover,pressed:sample.inputPressed,focused:sample.inputFocus})){
      const cue = row.shadow.match(/^(#[0-9a-f]{8}) 0px 0px 0px [\d.]+px inset/)?.[1] ?? row.border
      const pairs = [{id:'outside',kind:'nonText',foreground:cue,background:backdrop},
        {id:'inside',kind:'nonText',foreground:cue,background:row.bg,backdrop},
        {id:'adjacent',kind:'nonText',foreground:cue,background:row.border,backdrop}]
      if(state==='focused'){
        assert.ok(row.focus)
        pairs.push({id:'focus',kind:'nonText',foreground:row.focus,background:backdrop})
      }
      const results=createContrastEvaluator({theme:[],colors:[],foundations:[],opacity:[]},{pairs,backdrops:{}},'AA')().filter(r=>r.mode===mode)
      console.log('EMPTY',JSON.stringify({mode,state,row,results}))
      assert.equal(results.length,pairs.length)
      assert.ok(results.every(result=>result.status==='pass'),state+' empty Input '+mode)
    }
  }
  await other.close()
  const outer=await read(page,'light')
  await page.evaluate(()=>live.set('neutral','#3569A9'))
  const local=await read(page,'light')
  assert.deepEqual(local.button,outer.button)
  assert.deepEqual(local.input,outer.input)
  for(const id of ['card','panel','item'])assert.notEqual(local[id].bg,outer[id].bg)
  await page.evaluate(()=>live.reset('neutral'))
  assert.deepEqual(await read(page,'light'),outer)
  const inherited=await read(page,'nested')
  assert.deepEqual(inherited,await read(page,'dark'))
  await page.evaluate(manifest=>{
    window.inner=window.start(manifest,'nested')
    inner.setSeed('action','#295DB8')
  },manifest)
  assert.notDeepEqual(await read(page,'nested'),inherited)
  assert.deepEqual(await read(page,'light'),outer)
  await page.evaluate(()=>inner.destroy())
  assert.deepEqual(await read(page,'nested'),inherited)
  // Re-evaluate inherited choices, including Item over Panel.
  const alternate='#426781'
  const alternateBuild=compile(alternate)
  const recompiled=await open(alternateBuild)
  await page.evaluate(hex=>live.setSeed('action',hex),alternate)
  for(const mode of ['light','dark']){
    const updated=await states(page,mode)
    const rebuilt=await states(recompiled,mode)
    const current=contrast(mode,updated)
    const target=contrast(mode,rebuilt)
    console.log(alternate,mode,current,target)
    assert.deepEqual(updated,rebuilt)
    for(const id of ['card','item','panel']){
      assert.equal(target[id+'.text'][0],'pass')
      assert.equal(current[id+'.text'][0],'pass')
    }
  }
  await page.evaluate(()=>live.resetSeed('action'))
  assert.deepEqual(await read(page,'light'),before)
  const sequence=await page.evaluate(({manifest,hex})=>{
    const independent=document.body.appendChild(document.createElement('div'))
    independent.id='independent'
    const original=JSON.stringify(manifest)
    const key=manifest.roles.action.stops.find(s=>s.step===500).variable
    independent.style.setProperty(key,'#123456','important')
    const isolated=window.start(manifest,independent.id)
    const root=document.querySelector('#light')
    const unchanged=root.style.cssText
    const b=manifest.roles.accent.seedId
    const events=[]
    isolated.subscribe(ids=>events.push(ids))
    const state=()=>[isolated.get('action'),isolated.get('neutral'),isolated.get('accent')]
    const baseline=state()
    isolated.setSeed('action',hex)
    const first=state()
    isolated.set('neutral','#555555')
    isolated.setRoleSeed('action',b)
    const exceptions=state()
    isolated.setSeed('action','#345678')
    const preserved=state()
    isolated.setSeed(b,'#224488')
    const rebound=state()
    isolated.reset('action')
    const reset=state()
    isolated.resetSeed('action')
    const scoped=state()
    const observer=new MutationObserver(()=>{})
    observer.observe(independent,{attributeFilter:['style']})
    let rejected=false
    try{isolated.updateSeeds({action:'#887766',missing:'#000000'})}catch{rejected=true}
    const writes=observer.takeRecords().length
    observer.disconnect()
    const afterError=state()
    isolated.resetAll()
    const restored=state()
    const styles=[independent.style.getPropertyValue(key),independent.style.getPropertyPriority(key),independent.style.length]
    isolated.destroy()
    independent.remove()
    return {baseline,first,exceptions,preserved,rebound,reset,scoped,afterError,restored,
      styles,writes,rejected,events,outside:root.style.cssText===unchanged,intact:JSON.stringify(manifest)===original}
  },{manifest,hex})
  const {baseline,first,exceptions,preserved,rebound,reset,scoped}=sequence
  assert.deepEqual(first.map(r=>r.hex),[hex,hex,baseline[2].hex])
  assert.deepEqual(sequence.events[0],['action','neutral'])
  assert.deepEqual(exceptions,preserved)
  assert.equal(exceptions[0].seedId,manifest.roles.accent.seedId)
  assert.deepEqual(rebound.map(r=>r.hex),['#224488','#555555','#224488'])
  assert.equal(reset[0].hex,'#345678')
  assert.deepEqual(scoped,[baseline[0],rebound[1],rebound[2]])
  assert.ok(sequence.rejected && sequence.outside && sequence.intact)
  assert.equal(sequence.writes,0)
  assert.deepEqual(sequence.afterError,scoped)
  assert.deepEqual(sequence.restored,baseline)
  assert.deepEqual(sequence.styles,['#123456','important',1])
  assert.deepEqual(await read(page,'light'),before)
  console.log('Shared seed sequence',JSON.stringify(sequence))
}finally{await browser.close()}
