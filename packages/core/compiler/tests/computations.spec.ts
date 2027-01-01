import {it,expect} from 'vitest'
import {defineConfig} from '@alma-tokens/core-tokens/scale-contract'
import type {TokenTypeId} from '@alma-tokens/core-tokens'
import {resolveAuthored,makeAuthoredToken,authoredConsumers,type AuthoredDocument} from '../src/editor/dtcg/authored'
import {setCalculationPattern,copyCalculationPattern,expandCalculation,type CalculationPattern} from '../src/editor/dtcg/patterns'
import {exportAuthored,readAuthoredDocument} from '../src/editor/dtcg/authoredExport'
import {accessibility} from '../src/editor/accessibilityFunctions'
import {functionRegistry,evaluateCalculation,type FunctionLibrary} from '../src/editor/functions'
const px=(value:number)=>({value,unit:'px' as const})
const ref=(token:string)=>({token})
const op=(id:string,...args:any[])=>({op:'alma.'+id,version:1,args})
const token=(id:string,value:unknown,semanticType:TokenTypeId='dimension')=>makeAuthoredToken({id,semanticType,layer:'primitive'},value)
const result=(value:unknown,kind:TokenTypeId='dimension')=>resolveAuthored({out:token('id',value,kind)}).resolved.get('out')!.$value
const libs=[accessibility()]
const ops=functionRegistry(libs)
it.each(ops)('$id runs its shipped example and rejects its invalid example',fn=>{
 const example=(args:readonly unknown[])=>evaluateCalculation({op:fn.id,version:fn.version,args},fn.result==='numeric'?'number':fn.result,'example',ops,()=>{throw Error('Unbound')}).value
 expect(example(fn.example.args)).toEqual(fn.example.expected)
 expect(()=>example(fn.example.invalid)).toThrow()
})
it('resolves ordered references by identity, with deduplicated invalidation',()=>{
 const doc={height:token('a',px(40)),line:token('b',px(24)),space:token('c',op('divide',op('subtract',ref('a'),ref('b')),2)),
  twice:token('d',op('add',ref('c'),ref('c'))),other:token('other',px(40))}
 expect(resolveAuthored(doc).resolved.get('space')?.$value).toEqual(px(8))
 doc.height=token('a',px(44))
 expect(resolveAuthored(doc).resolved.get('twice')?.$value).toEqual(px(20))
 expect(authoredConsumers(doc,'height')).toEqual(['space','twice'])
 expect(resolveAuthored(doc).dependencies.get('twice')).toEqual(new Set(['space']))
 expect(result(op('multiply',op('add',10,2),3),'number')).toBe(36)
 expect(result(op('add',op('multiply',10,3),2),'number')).toBe(32)
 expect(result(op('clamp',px(42),px(10),px(16)))).toEqual(px(16))
})
it('preserves units, scalar ratios and signed ties',()=>{
 expect(result(op('multiply',px(16),1.5))).toEqual(px(24))
 expect(result(op('add',{unit:'s',value:.2},{unit:'ms',value:50}),'duration')).toEqual({unit:'ms',value:250})
 expect(result(op('multiply',px(24),0))).toEqual(px(0))
 for(const [n,mode,want] of [[13,'floor',12],[13,'ceil',16],[13,'nearest',12],[-2,'nearest',-4],[2,'nearest',4]] as const)
  expect(result(op('roundToStep',px(n),px(4),mode))).toEqual(px(want))
 for(const expr of [op('roundToStep',px(13),px(-4)),op('divide',px(0),0),op('multiply',px(1),px(2)),
  op('clamp',px(1),px(4),px(0)),op('add',px(1),{unit:'rem',value:1}),op('evil',1),op('divide',px(16),Number.MIN_VALUE)])
  expect(()=>result(expr)).toThrow(/out/)
 expect(()=>result(op('add',1,1),'cubicBezier')).toThrow(/cannot return/)
 expect(()=>result(Array.from({length:15}).reduce((v)=>op('add',v,px(1)),px(1) as unknown))).toThrow(/limit/)
})
const rgb=(n:number,alpha=1)=>({colorSpace:'srgb',components:[n,n,n],alpha})
it('preserves translucent endpoints and HCT identity without implicit correction',()=>{
 const a=rgb(0),b=rgb(1)
 const mix=(t:number,x=a,y=b)=>result(op('mix',x,y,t),'color') as typeof a
 expect(mix(0)).toEqual(a)
 expect(mix(1)).toEqual(b)
 expect(mix(.5).components[0]).toBeCloseTo(.7353569830524495,10)
 expect(mix(.2,rgb(0,.5),rgb(1,0)).alpha).toBeCloseTo(.4,10)
 expect(mix(.5,rgb(1,0),rgb(0,0))).toEqual(rgb(0,0))
 expect(result(op('shiftTone',rgb(.235,.2),0),'color')).toEqual(rgb(.235,.2))
 const tree=resolveAuthored({out:token('icon',op('shiftTone',rgb(0,.2),50),'color')}).calculations.get('out')!
 expect(tree.tone?.requested).toBe(50)
 expect(tree.tone?.achieved).toBeCloseTo(50,0)
 expect(tree.value).toMatchObject({alpha:.2})
 expect(()=>result(op('shiftTone',a,-10),'color')).toThrow(/HCT/)
})
it('restores exact pins without executing serialized payloads',()=>{
 const custom:FunctionLibrary={id:'fixture',version:1,functions:[{...libs[0].functions[0],id:'fixture.ratio'}]}
 const config=defineConfig({modules:{functions:[...libs,custom]}})
 expect(()=>defineConfig({modules:{functions:[...libs,...libs]}})).toThrow(/Duplicate/)
 expect(()=>defineConfig({modules:{functions:[{...custom,functions:[...custom.functions,...custom.functions]}]}})).toThrow(/Duplicate/)
 const doc={ratio:token('ratio',{op:'fixture.ratio',version:1,args:[rgb(0),rgb(1)]},'number')}
 expect(()=>resolveAuthored(doc,{functions:[]})).toThrow(/fixture.ratio@1/)
 const reopened=JSON.parse(JSON.stringify({...doc,other:token('other',px(0))}))
 expect(()=>resolveAuthored(reopened,{functions:[{...custom,version:2,functions:[{...custom.functions[0],version:2}]}]})).toThrow(/fixture.ratio@1/)
 expect(resolveAuthored(reopened,config.modules).resolved.get('ratio')?.$value).toBe(21)
})
it('applies a pattern to two sizes, detaches, guards users and detects mixed cycles',()=>{
 const rule:CalculationPattern={id:'cap',name:'Cap',parameters:[{id:'height',kind:'dimension',name:'Height'}],result:'dimension',
  body:op('min',op('multiply',{parameter:'height'},.5),px(16))}
 const instance=(id:string)=>({pattern:'cap',arguments:{height:ref(id)}})
 const pair={small:token('sm',px(24)),big:token('lg',px(40)),first:token('one',instance('sm')),second:token('two',instance('lg'))}
 const doc=setCalculationPattern(pair,'cap',rule)
 expect(resolveAuthored(doc).resolved.get('first')?.$value).toEqual(px(12))
 expect(resolveAuthored(doc).resolved.get('second')?.$value).toEqual(px(16))
 const clone=copyCalculationPattern(rule,'copy','Copy',()=> 'different')
 expect(JSON.stringify(clone.body)).toContain('different')
 expect(()=>setCalculationPattern(doc,'cap')).toThrow(/first/)
 const detached={...doc,first:token('one',expandCalculation(doc,instance('sm'),'dimension'))}
 const changed=setCalculationPattern(detached,'cap',{...rule,name:'New',body:op('min',{parameter:'height'},px(4))})
 expect(resolveAuthored(changed).resolved.get('first')?.$value).toEqual(px(12))
 expect(resolveAuthored(changed).resolved.get('second')?.$value).toEqual(px(4))
 expect(authoredConsumers(changed,'small')).toEqual(['first'])
 expect(()=>resolveAuthored({...doc,small:token('sm','{extra}'),extra:token('extra',op('add',ref('one'),px(1)))})).toThrow(/Circular/)
})
it('projects DTCG snapshots, keeps aliases, gradient fields and restores the extended source',()=>{
 const doc:AuthoredDocument={ink:token('ink',rgb(0,.8),'color'),icon:token('icon',op('multiplyAlpha',ref('ink'),.6),'color'),
  wash:token('wash',[{color:'{icon}',position:0},{color:'{ink}',position:1}],'gradient'),other:token('other','{icon}','color')}
 const plain=JSON.parse(exportAuthored(doc,'strict').text)
 expect(plain.icon.$value.alpha).toBe(.48)
 expect(plain.other.$value).toBe('{icon}')
 expect(plain.wash.$value[0].color).toBe('{icon}')
 expect(readAuthoredDocument(JSON.parse(exportAuthored(doc,'alma').text))).toEqual(doc)
 expect(readAuthoredDocument(plain)).toEqual(plain)
})

import {compileAuthoredWeb,webProfile,withWebProfile} from '../src/editor/dtcg/transformations'
import {radiusExample} from '../src/editor/dtcg/radiusExample'
it('lowers only reachable live subtrees and repeats aliases at empty writable scopes',()=>{
 const doc=radiusExample()
 const original=JSON.stringify(doc)
 const plan=compileAuthoredWeb(doc)
 expect(plan.declarations.get('--panel-radius')).toContain('var(--radius-scale)')
 expect(plan.declarations.get('--panel-radius')).toContain('6px')
 expect(plan.boundary.get('--button-radius')).toBe('var(--control-radius)')
 expect(plan.boundary.has('--radius-base')).toBe(false)
 expect(plan.declarations.get('--unrelated')).toBe('12px')
 expect(plan.text).toBe(exportAuthored(doc,'css').text)
 const pruned=compileAuthoredWeb(doc,webProfile(doc),{},['panel.radius'])
 expect(pruned.text).not.toContain('--unrelated')
 const dynamic=compileAuthoredWeb(doc,{mode:'dynamic',runtimeTokens:[]})
 expect(dynamic.declarations.get('--unrelated')).toBe('calc(var(--spacing) * 2)')
 const snapshot=compileAuthoredWeb(doc,{mode:'static',runtimeTokens:[]})
 expect(snapshot.declarations.get('--panel-radius')).toBe('14px')
 expect(snapshot.warnings.join()).toContain('Rebuild')
 expect(compileAuthoredWeb(doc).text).toBe(plan.text)
 expect(original).toBe(JSON.stringify(doc))
 expect(webProfile(readAuthoredDocument(JSON.parse(exportAuthored(doc,'alma').text)))).toEqual(webProfile(doc))
})
it('rejects unsafe or missing live paths with no output fallback',()=>{
 const ink=token('base',rgb(.5),'color')
 const doc={ink,other:token('shifted',op('shiftTone',ref('base'),10),'color')}
 expect(()=>compileAuthoredWeb(doc,{mode:'hybrid',runtimeTokens:['base']})).toThrow(/shiftTone/)
 expect(()=>compileAuthoredWeb(doc,{mode:'static',runtimeTokens:['base']})).toThrow(/static/)
 expect(()=>compileAuthoredWeb(doc,{mode:'hybrid',runtimeTokens:['unknown']})).toThrow(/Unknown/)
 expect(()=>compileAuthoredWeb(doc,{mode:'hybrid',runtimeTokens:['shifted']})).toThrow(/writable/)
 expect(()=>compileAuthoredWeb({'a-b':ink,a:{b:token('b',rgb(0),'color')}})).toThrow(/collision/)
 const dangerous={n:token('n',2,'number'),value:token('v',op('divide',px(4),ref('n')))}
 expect(()=>compileAuthoredWeb(dangerous,{mode:'dynamic',runtimeTokens:[]})).toThrow(/divisor/)
 expect(exportAuthored(withWebProfile(doc),'css').text).toContain('color(srgb')
})
it('converts typed leaves once before composing and detects unrepresentable color alpha',()=>{
 const shadow=(value:number)=>({color:rgb(1,.6),offsetX:px(value),offsetY:px(0),spread:px(0),blur:px(16)})
 const doc={shape:token('shape',px(24)),divider:token('divider',px(1),'borderWidth'),time:token('time',{unit:'ms',value:1},'duration'),
  layers:token('layers',[shadow(16),shadow(32)],'shadow')}
 const render=(rootSize:number)=>compileAuthoredWeb(doc,{mode:'static',runtimeTokens:[],dimension:'rem',keepPx:['borderWidth'],duration:'s',color:'hex',rootSize}).declarations
 expect(render(16).get('--shape')).toBe('1.5rem')
 expect(render(20).get('--shape')).toBe('1.2rem')
 expect(render(16).get('--time')).toBe('0.001s')
 expect(render(16).get('--divider')).toBe('1px')
 expect(render(16).get('--layers')).toBe('1rem 0rem 1rem 0rem #ffffff99, 2rem 0rem 1rem 0rem #ffffff99')
 expect(()=>compileAuthoredWeb({color:token('color',rgb(1,.5),'color')},{mode:'static',runtimeTokens:[],color:'hex'})).toThrow(/alpha/)
})
import {authoredSession,reviewAuthored,applyAuthored,editableSubset} from '../src/editor/dtcg/authored'
import {initialize,readRegistry,applyTheme,defineTheme,registryStylesheet} from '../src'
it('recomputes affected calls only and never trusts stale reviews',()=>{
 const update=authoredSession()
 const doc=radiusExample()
 const first=update(doc)
 const second=update({...doc,radius:{...doc.radius as object,scale:token('scale',0,'number')}})
 expect(second.calculations.get('panel.radius')).not.toBe(first.calculations.get('panel.radius'))
 expect(second.calculations.get('unrelated')).toBe(first.calculations.get('unrelated'))
 expect(second.resolved.get('button.radius')?.$value).toEqual(px(0))
 const {config}=initialize({starter:'empty',platformEnabled:false})
 const draft=reviewAuthored(config,doc)
 config.authoredTokens={a:token('a',px(6))}
 expect(()=>applyAuthored(config,draft)).toThrow(/Stale/)
})
it('allows unrelated edits offline, refuses a broken replacement and restores pins',()=>{
 const {config}=initialize({starter:'empty',platformEnabled:false})
 const doc={value:token('value',{op:'accessibility.contrastRatio',version:1,args:[rgb(0),rgb(1)]},'number'),alias:token('alias','{value}','number')}
 config.authoredTokens=doc
 const subset=editableSubset(doc)
 expect([...subset.unavailable.keys()]).toEqual(['value','alias'])
 const review=reviewAuthored(config,{...doc,x:token('x',px(2))})
 expect(review.diagnostics).toEqual([])
 applyAuthored(config,review)
 const copy=JSON.parse(JSON.stringify(config.authoredTokens))
 expect(()=>resolveAuthored(copy)).toThrow(/accessibility/)
 expect(resolveAuthored(copy,{functions:libs}).resolved.get('alias')?.$value).toBe(21)
 expect(reviewAuthored(config,{...copy,y:token('y','{value}','number')}).diagnostics.join()).toContain('y')
})
it('compiles typed theme inputs and preserves declared runtime scope in registry CSS',()=>{
 const {config}=initialize({starter:'empty',platformEnabled:false})
 config.authoredTokens=radiusExample()
 const source=defineTheme({calculations:{'panel.inset':{id:'inset',kind:'dimension',value:{unit:'px',value:8}}}})
 const registry=readRegistry(applyTheme(config,source),'oklch',{includeRecipes:false})
 const css=registryStylesheet(registry,{prefix:'demo'},'css')
 expect(css).toContain('var(--demo-authored-radius-scale)')
 expect(css).toContain('[data-alma-scope]')
 expect(css).toContain('--demo-authored-panel-radius')
 expect(Object.values(registry.authored!)[0]['panel.radius'].value).toEqual(px(12))
 expect(resolveAuthored(config.authoredTokens).resolved.get('panel.radius')?.$value).toEqual(px(14))
},60000)

import {applyConfiguration,productArtifact} from '../src'
import {authoredContext} from '../src/editor/dtcg/authored'
it('reads the same canonical input through active density and Platform bindings',()=>{
 const core=initialize({}).config
 const path='component.default.archetypes.control.size.md.height'
 const id=path.replaceAll('.','/')
 const config=applyConfiguration(core,{},{platform:{name:'hmi',geometry:{[path]:{reference:'sizing.7',density:{compact:'sizing.6'}}}}})
 const registry=readRegistry(config)
 const source=registry.tokens.find(t=>t.metadata.id===id)!
 const type=source.semanticType??'sizing'
 const doc={half:makeAuthoredToken({id:'half',layer:'component',semanticType:type},op('multiply',ref(id),.5))}
 const context=authoredContext(config,'light',registry)
 for(const density of ['compact','comfortable'] as const){
  const row=resolveAuthored(doc,{...context,density}).resolved.get('half')!
  expect(row.$value).toEqual(px(registry.inspection!.platform!.geometry[path][density].value/2))
 }
 expect(core.authoredTokens).toBeUndefined()
},120000)
it('retains live dependencies and removes unconsumed scoped outputs from a product',()=>{
 const {config}=initialize({starter:'empty',platformEnabled:false})
 config.authoredTokens=radiusExample()
 const registry=readRegistry(config)
 const reduced=productArtifact(registry,{mode:'optimized',authored:['panel','button']}).registry
 const css=registryStylesheet(reduced,{prefix:'app'},'css')
 expect(css).toContain('var(--app-authored-radius-scale)')
 expect(css).toContain('--app-authored-control-radius')
 expect(css).not.toContain('--app-authored-unrelated')
 expect(registryStylesheet(registry,{prefix:'app'},'css')).toContain('--app-authored-unrelated')
},60000)

it('requires an explicit choice on stale extended fallbacks and preserves unknown metadata',()=>{
 const source={...radiusExample(),$extensions:{...radiusExample().$extensions as object,'vendor.foo':{author:'original'}}}
 const data=JSON.parse(exportAuthored(source,'alma').text)
 data.panel.radius.$value=px(20)
 expect(()=>readAuthoredDocument(data)).toThrow(/Stale/)
 expect(readAuthoredDocument(data,'source')).toEqual(source)
 expect(resolveAuthored(readAuthoredDocument(data,'portable')).resolved.get('panel.radius')?.$value).toEqual(px(20))
})
it('allows negative intermediate times but validates the final destination',()=>{
 const ms=(value:number)=>({value,unit:'ms'})
 expect(result(op('add',op('subtract',ms(3),ms(4)),ms(1)),'duration')).toEqual(ms(0))
 expect(()=>result(op('subtract',ms(3),ms(4)),'duration')).toThrow()
})
import {calculationDelivery} from '../src/editor/dtcg/transformations'
it('reports per-target stages from actual compilation and leaves fixtures distinct',()=>{
 const doc=radiusExample()
 const rows=calculationDelivery(doc,'panel.radius')
 expect(rows.map(row=>[row.target,row.stage,row.method,row.evidence])).toEqual([
  ['CSS','runtime','expression','verified'],['SCSS','runtime','expression','fixture-only'],
  ['DTCG','build','resolved','verified'],['Style Dictionary','build','resolved','fixture-only']
 ])
 expect(rows[0].retained).toContain('--radius-scale')
 const tone=withWebProfile({first:token('first',rgb(.3),'color'),tone:token('tone',op('shiftTone',ref('first'),5),'color')},{mode:'hybrid',runtimeTokens:['first']})
 expect(calculationDelivery(tone,'tone')[0]).toMatchObject({method:'unsupported',reason:expect.stringContaining('shiftTone')})
})
