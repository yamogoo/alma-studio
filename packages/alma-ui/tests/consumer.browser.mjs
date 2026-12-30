import {chromium} from 'playwright'
import {execFileSync} from 'node:child_process'
import {copyFileSync,mkdtempSync,readFileSync,writeFileSync,readdirSync,realpathSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

const root=fileURLToPath(new URL('../../../',import.meta.url))
const cwd=mkdtempSync(join(tmpdir(),'alma-vue-consumer-'))
const manifest=dir=>JSON.parse(readFileSync(join(dir,'package.json'),'utf8'))
// One-shot Vite builds do not need Sass's optional native file watcher.
const overrides={'sass>@parcel/watcher':'-'}
for(const folder of ['generators/colors','generators/foundations','generators/typography',
  'packages/core/tokens','packages/tokens','packages/core/compiler','packages/alma-ui']){
  const dir=join(root,folder)
  const {name,version}=manifest(dir)
  execFileSync('pnpm',['pack','--pack-destination',cwd],{cwd:dir})
  const archive=name.slice(1).replace('/','-')+'-'+version+'.tgz'
  overrides[name]='file:./'+archive
  if(name==='@alma-tokens/alma-ui'){
    const files=execFileSync('tar',['-tzf',archive],{cwd,encoding:'utf8'}).split('\n')
    assert.ok(files.includes('package/dist/styles.css'))
    assert.ok(files.includes('package/contracts/components.json'))
    assert.ok(!files.some(path=>/storybook-static|\/tests\/|\/__tests__\/|\.stories\./.test(path)))
  }
}
const installed=id=>manifest(join(root,'packages/alma-ui/node_modules',id)).version
// Match the workspace's actual resolved versions rather than cached registry tags.
const recorded=new Set()
function pin(dir){
  const location=realpathSync(dir)
  if(recorded.has(location))return
  recorded.add(location)
  const {name,version,dependencies}=manifest(location)
  for(const id of Object.keys(dependencies??{})){
    if(id.startsWith('@alma-tokens/'))continue
    const modules=location.slice(0,location.lastIndexOf(sep+'node_modules'+sep)+('/node_modules/'.length))
    const child=join(modules,id)
    overrides[name+'@'+version+'>'+id]=manifest(child).version
    pin(child)
  }
}
const kit=manifest(join(root,'packages/alma-ui'))
const transitive=Object.keys(kit.dependencies).filter(id=>!id.startsWith('@alma-tokens/'))
for(const id of ['vue','@vitejs/plugin-vue','vite','sass','@lucide/vue',...transitive])
  pin(join(root,'packages/alma-ui/node_modules',id))
const dependency=id=>[id,overrides[id]??installed(id)]
const project={
  private:true,name:'independent-vue-consumer',type:'module',packageManager:manifest(root).packageManager,
  dependencies:{vue:installed('vue')},
  devDependencies:{
    ...Object.fromEntries(['@alma-tokens/compiler','vite','sass','@vitejs/plugin-vue'].map(dependency)),
    typescript:manifest(join(root,'node_modules/typescript')).version,
  },
  pnpm:{overrides},
}
for(const file of ['build.mjs','application.mjs','own.mjs','standalone.mjs'])copyFileSync(new URL('./consumer/'+file,import.meta.url),join(cwd,file))
console.log('Independent workspace',cwd)
// Resolve the packages' exported type subpaths in imported Vue prop types.
writeFileSync(join(cwd,'tsconfig.json'),JSON.stringify({
  compilerOptions:{module:'ESNext',moduleResolution:'Bundler',target:'ES2022',strict:true,skipLibCheck:true,noEmit:true},
}))
function compile(connected){
  writeFileSync(join(cwd,'package.json'),JSON.stringify(project))
  execFileSync('pnpm',['install','--offline','--ignore-scripts','--no-frozen-lockfile'],{cwd,stdio:'inherit'})
  execFileSync(process.execPath,['build.mjs',...connected?['--connected']:[]],{cwd,stdio:'inherit'})
  console.log('Consumer dependencies',project.dependencies)
}
const dist=join(cwd,'dist')
const browser=await chromium.launch()
async function independent(stage){
  compile(false)
  const page=await browser.newPage()
  await page.setContent('<div id="app"></div>')
  for(const name of readdirSync(dist).filter(file=>file.endsWith('.css')))await page.addStyleTag({path:join(dist,name)})
  await page.addScriptTag({path:join(dist,'app.js')})
  const heights=await page.getByRole('button',{name:'Custom button'}).evaluate(node=>{
    const height=()=>getComputedStyle(node).height
    const initial=height()
    node.parentElement.style.setProperty('--alma-sizing-archetype-control-md-height','53px')
    return [initial,height()]
  })
  assert.deepEqual(heights,['36px','53px'])
  console.log(stage,heights)
  await page.close()
}
try{
  await independent('Before installation')
  project.dependencies=Object.fromEntries(['vue','@alma-tokens/alma-ui','@lucide/vue'].map(dependency))
  compile(true)
  const page=await browser.newPage({reducedMotion:'reduce'})
  const errors=[]
  page.setDefaultTimeout(7500)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',message=>{
    if(message.type()==='error'||message.text().includes('[Vue warn]'))errors.push(message.text())
  })
  await page.setContent('<div id="app"></div>')
  for(const name of readdirSync(dist).filter(file=>file.endsWith('.css')))await page.addStyleTag({path:join(dist,name)})
  await page.addStyleTag({content:'* { transition:none!important; animation:none!important }'})
  await page.addScriptTag({path:join(dist,'app.js')})
  const scope=page.locator('#local')
  if(process.env.CARD_PROJECT){
    const sample=JSON.parse(readFileSync(process.env.CARD_PROJECT+'.styles','utf8'))
    const card=scope.locator('.alma-interactive-card[data-intent=ocean][data-treatment=quiet]')
    const sibling=scope.locator('.alma-interactive-card[data-intent=neutral]')
    const read=target=>target.evaluate(el=>{
      const part=name=>getComputedStyle(el.querySelector('.alma-'+name))
      const surface=part('interactive-card__surface')
      return {title:part('card-title').color,description:part('card-description').color,
        background:surface.backgroundColor,border:surface.borderTopColor,shadow:surface.boxShadow}
    })
    async function compare(key){
      const {hover,pressed,...expected}=sample[key]
      const actual=await read(card)
      assert.deepEqual(actual,expected)
      console.log('InteractiveCard',key,actual)
    }
    await page.mouse.move(1,1)
    const baseline=await read(sibling)
    await compare('normal')
    await scope.evaluate(el=>{el.style.setProperty('--primary','magenta');el.style.setProperty('--card','lime')})
    await compare('normal')
    await card.hover()
    await compare('hover')
    await page.mouse.down()
    await compare('pressed')
    await page.mouse.up()
    assert.deepEqual(await read(sibling),baseline)
  }
  const trigger=scope.getByRole('button',{name:'Edit format',exact:true})
  const input=scope.getByRole('textbox',{name:'Name'})
  await trigger.waitFor()
  await trigger.locator('svg.lucide-shield').waitFor()
  const sizes=await scope.evaluate(root=>{
    const own=root.querySelector('#own'),control=root.querySelector('.alma-button')
    const key='--alma-sizing-archetype-control-md-height'
    const read=()=>[own,control].map(node=>getComputedStyle(node).height)
    const result=[read()]
    root.style.setProperty(key,'53px')
    result.push(read())
    control.style.setProperty(key,'48px')
    result.push(read())
    root.style.setProperty(key,'56px')
    result.push(read())
    control.style.removeProperty(key)
    result.push(read())
    root.style.removeProperty(key)
    result.push(read())
    return result
  })
  assert.deepEqual(sizes,[['36px','36px'],['53px','53px'],['53px','48px'],['56px','48px'],['56px','56px'],['36px','36px']])
  await input.fill('Sample')
  assert.equal(await input.inputValue(),'Sample')
  const dialog=scope.getByRole('dialog',{name:'Edit format'})
  const combo=dialog.getByRole('combobox',{name:'Format'})
  const list=dialog.getByRole('listbox')
  const focus=locator=>locator.and(page.locator(':focus')).waitFor()
  const key=name=>page.keyboard.press(name)
  const events=()=>page.evaluate(()=>window.consumer.events.splice(0))
  assert.deepEqual(await events(),['input'])
  async function checkOverlay(mode){
    const observed=await dialog.evaluate(panel=>{
      const popup=panel.querySelector('.alma-select__content')
      const proof=document.createElement('span')
      panel.append(proof)
      try{
        const result={}
        for(const [node,property,name] of [
          [panel,'backgroundColor','color-composition-dialog-bg'],
          [panel,'paddingTop','sizing-composition-dialog-inset'],
          [panel,'borderRadius','sizing-composition-dialog-radius'],
          [popup,'backgroundColor','color-composition-popover-bg'],
          [popup.querySelector('[aria-selected=true]'),'minHeight','sizing-archetype-control-md-height'],
        ]){
          const token='--alma-'+name
          if(!getComputedStyle(proof).getPropertyValue(token).trim())throw Error('Missing '+token)
          proof.style[property]='var('+token+')'
          const value=getComputedStyle(node)[property]
          if(value!==getComputedStyle(proof)[property])throw Error(token+' produced '+value+' instead of '+getComputedStyle(proof)[property])
          result[name]=value
        }
        return result
      }finally{proof.remove()}
    })
    console.log(mode,observed)
    await page.screenshot({path:join(cwd,mode+'.png')})
  }
  async function open(){
    await trigger.focus()
    await key('Enter')
    await focus(combo)
    await key('Enter')
    await list.waitFor()
    await page.waitForFunction(()=>document.activeElement?.closest('[role=listbox],[role=option]'))
    assert.equal(await page.getByRole('listbox').count(),1)
    assert.equal(await list.evaluate(node=>getComputedStyle(node).direction),'rtl')
  }
  await open()
  const color=()=>dialog.evaluate(node=>getComputedStyle(node).backgroundColor)
  const light=await color()
  await checkOverlay('light')
  await page.evaluate(()=>window.consumer.change('dark'))
  await page.waitForFunction(light=>getComputedStyle(document.querySelector('[role=dialog]')).backgroundColor!==light,light)
  const dark=await color()
  await checkOverlay('dark')
  await scope.evaluate(node=>{
    node.style.setProperty('--primary','red')
    node.style.setProperty('--card','red')
  })
  assert.equal(await color(),dark)
  await key('Escape')
  await list.waitFor({state:'hidden'})
  await focus(combo)
  await key('Escape')
  await dialog.waitFor({state:'hidden'})
  await focus(trigger)
  assert.deepEqual(await events(),['dialog.open','list.open','list.close','dialog.close'])
  await open()
  await key('End')
  await list.locator('[role=option][data-highlighted]').filter({hasText:'Number'}).waitFor()
  await key('Enter')
  await list.waitFor({state:'hidden'})
  await focus(combo)
  assert.match(await combo.innerText(),/Number/)
  await key('Tab')
  const close=dialog.getByRole('button',{name:'Close',exact:true})
  await focus(close)
  assert.ok(await close.evaluate(node=>node.matches(':focus-visible')))
  await key('Enter')
  await dialog.waitFor({state:'hidden'})
  await focus(trigger)
  const committed=await events()
  assert.equal(committed.filter(name=>name==='b').length,1)
  assert.deepEqual(committed.filter(name=>name!=='b'),['dialog.open','list.open','list.close','dialog.close'])
  await open()
  await page.evaluate(()=>window.consumer.dispose())
  assert.equal(await page.locator('[role=dialog],[role=listbox]').count(),0)
  assert.deepEqual(errors,[])
  console.log('Consumer Geometry, scoped glyph, local override, reset, RTL nested overlays, theme changes and focus passed',sizes,light,dark)
  await page.close()
  project.dependencies={vue:installed('vue')}
  await independent('After package removal')
}finally{await browser.close()}
