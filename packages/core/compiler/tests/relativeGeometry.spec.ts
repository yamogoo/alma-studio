import {it,expect} from 'vitest'
import {initialize,buildTheme,productRules,emptyProduct,applyConfiguration,recipeLength,readRegistry,prepareRegistry,resolvePackage,extendedDocument,stageDocument,tokenQuery,documentRelations} from '../src'
import {resolveProduct} from '@alma-tokens/core-tokens/product'
import {validateDocument} from '../src/editor/dtcg/validator'
import {resolveGeometryToken} from '../src/editor/tokenArchitecture'
import type {StyleValue} from '../src/editor/recipeStyles'
const path='component/default/archetypes/control/size/md/height'
const height={token:path}
const radius:StyleValue={op:'multiply',args:[height,0.5]}
const alignment={op:'divide',args:[{op:'subtract',args:[height,{token:'label-sm/line-height'}]},2]}
function project(){
 const config=initialize({}).config
 config.components.recipeOverrides={version:2,appearances:{light:{Button:[{when:{size:'md'},set:{root:{
  minWidth:{op:'multiply',args:[height,2.25]},borderRadius:structuredClone(radius) as StyleValue,
  paddingBlockStart:alignment as StyleValue,
 }}}]}}}
 return config
}
it('guards units, absent bounds, non-finite math, runtime inputs, aliases and negative geometry',()=>{
 const read=(node:unknown)=>recipeLength(node as StyleValue,()=>8,'borderRadius').value
 expect(read(radius)).toBe(4)
 expect(read({op:'add',args:[height,height]})).toBe(16)
 const cycle={op:'multiply',args:[] as unknown[]}
 cycle.args.push(cycle,2)
 for(const x of [cycle,'50%',NaN,{input:'height'},{op:'subtract',args:[height,3]},
  {op:'divide',args:[height,0]},{op:'multiply',args:[height,Infinity]},
  {op:'multiply',args:[height,-1]},{op:'multiply',args:[height,height]},
  {token:'theme/default/text/foreground'},{op:'pow',args:[height,4]}])expect(()=>read(x)).toThrow()
 expect(()=>resolveGeometryToken([{id:path,reference:path}],[],path)).toThrow(/cycle/)
})
it('computes per pinned profile and density without changing authored dimensions or hit area',()=>{
 const config=project()
 config.components.recipeOverrides!.appearances.light.Button.push({when:{size:'md',state:'pressed'},set:{root:{borderRadius:'7px'}}})
 const snapshot=JSON.stringify(config)
 const heights=new Set<number>()
 for(const name of ['desktop','hmi'] as const){
  const copy=applyConfiguration(config,{platform:{name,interaction:{minTargetSize:60}}})
  if(name==='hmi'){
   const unreachable=structuredClone(copy)
   unreachable.components.recipeOverrides!.appearances.light.Button[1].when.state='hover'
   expect(()=>buildTheme(unreachable,'light')).toThrow(/Unreachable selector Button.state.hover/)
  }
  const g=buildTheme(copy,'light').generated
  const rules=productRules(copy,g,emptyProduct())
  for(const density of ['compact','default','comfortable'] as const){
   const b=resolveProduct(rules,{viewport:720,density,appearance:'light'},true).components.Button
   const h=resolveGeometryToken(g.components,g.foundations,path,density)
   heights.add(h)
   const pressed=resolveProduct(rules,{viewport:720,density,appearance:'light'},true,{Button:['pressed']})
   expect(pressed.components.Button.properties['root.borderRadius'].value).toBe(7)
   expect(b.properties['root.borderRadius'].value).toBe(h/2)
   expect(b.properties['root.minWidth'].value).toBe(h*2.25)
   expect(b.properties['root.paddingBlockStart'].value).toBe((h-g.typography.find(r=>r.id==='label-sm')!.lineHeight)/2)
   expect(b.layoutHeight).toBeGreaterThanOrEqual(60)
  }
 }
 expect(heights.size).toBeGreaterThan(1)
 expect(JSON.stringify(config)).toBe(snapshot)
},120000)
it('retains the original AST and dependencies outside the standard token graph',()=>{
 const config=project()
 const before=performance.now()
 const registry=readRegistry(config)
 const model=prepareRegistry(registry,{prefix:'alma'})
 const rows=documentRelations(model.componentRecipes).filter(r=>r.origin==='override')
 expect(rows.some(r=>r.sources.includes('label-sm/line-height')&&r.sources.includes(path))).toBe(true)
 const result=tokenQuery(model)({id:path})
 expect(result).toMatchObject({relations:expect.arrayContaining([expect.objectContaining({origin:'override'})])})
 expect(validateDocument(resolvePackage(model,{}))).toEqual([])
 const extended=extendedDocument(model,{})
 expect(JSON.stringify(stageDocument(extended,registry).document)).toContain('"multiply"')
 console.log({ms:performance.now()-before,tokens:model.tokens.length,derived:rows.length})
 const rule=config.components.recipeOverrides!.appearances.light.Button[0]
 rule.set.root.borderRadius={op:'divide',args:[height,0]}
 expect(()=>buildTheme(config,'light')).toThrow(/zero/)
},120000)
