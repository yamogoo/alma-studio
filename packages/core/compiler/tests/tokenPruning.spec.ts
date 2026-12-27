import {expect,it} from 'vitest'
import {initialize,productArtifact,readRegistry,registryStylesheet,prepareRegistry,resolvePackage} from '../src'
import {flatten} from '../src/editor/dtcg/graph'
import {contextCombinations} from '../src/editor/dtcg/resolver'
import {alias,type Registry,type SourceToken} from '../src/editor/dtcg/types'
import {registryTypeScript} from '../src/editor/dtcg/typescript'

it('keeps public Input states across axes and removes unconsumed Surface paths only in the artifact',()=>{
 const config=initialize({revision:45}).config
 const core=readRegistry(config)
 const full={...core,componentRecipes:core.componentRecipes!.filter(r=>r.id==='Input')}
 const before=JSON.stringify(full)
 const result=productArtifact(full,{mode:'optimized'})
 const optimized=result.registry
 const input=full.componentRecipes[0]
 expect(input.tokenRefs.appearance.length).toBeGreaterThan(0)
 expect(result.report.unused).toBeGreaterThan(0)
 const ids=new Set(optimized.tokens.map(t=>t.metadata.id))
 const removed=full.tokens.filter(t=>!ids.has(t.metadata.id))
 expect(removed.some(t=>t.metadata.archetype==='controlSurface')).toBe(true)
 for(const t of full.tokens.filter(t=>input.tokenRefs.appearance.includes(t.metadata.id)))expect(ids.has(t.metadata.id)).toBe(true)
 const options={prefix:'alma'}
 const a=prepareRegistry(full,options),b=prepareRegistry(optimized,options)
 const contexts=contextCombinations(full.axes)
 for(const context of contexts){
  const all=flatten(resolvePackage(a,context,'resolve'))
  for(const [path,row] of flatten(resolvePackage(b,context,'resolve'))){
   if(JSON.stringify(all.get(path)?.$value)!==JSON.stringify(row.$value))throw Error(path+' changed')
  }
 }
 const css=registryStylesheet(optimized,options,'css')
 expect(css.length).toBeLessThan(registryStylesheet(full,options,'css').length)
 expect(registryStylesheet(optimized,options,'scss')).toBeTruthy()
 expect(registryTypeScript(optimized,options)).toContain('tokenNames')
 const keep=productArtifact(full,{mode:'optimized',retain:[removed[0].metadata.id]},result.index)
 expect(keep.report.exported).toBeGreaterThan(ids.size)
 expect(productArtifact(full,{mode:'full'}).registry.tokens).toEqual(full.tokens)
 expect(JSON.stringify(full)).toBe(before)
 console.log('Pruning equivalence',contexts.length,full.tokens.length,optimized.tokens.length)
},180000)

it('updates shared aliases, handles dynamic retention and rejects unknown roots, cycles and broken references',()=>{
 function row(id:string,value:unknown):SourceToken{
  return {metadata:{id,owner:'palette',family:'palette',layer:'primitive',category:'color',sourcePath:id,provenance:'test',property:'tone'},type:'number',value}
 }
 const registry={tokens:[row('a',alias('b')),row('b',alias('c')),row('c',1),row('unused',0),row('public/x',2)]} as Registry
 const options={mode:'optimized' as const,bindings:['a'],dynamic:['public']}
 const first=productArtifact(registry,options)
 expect(first.index.reverse.get('b')?.has('a')).toBe(true)
 expect(first.report.reasons.c).toEqual({via:'b',kind:'dependency'})
 expect(first.report.unused).toBe(1)
 registry.tokens[0]=row('a',{parts:[alias('c'),alias('public/x')]})
 const updated=productArtifact(registry,options,first.index)
 expect(updated.index.reverse.has('b')).toBe(false)
 expect(updated).toEqual(productArtifact(registry,options))
 expect(()=>productArtifact(registry,{...options,retain:['unknown']})).toThrow(/Unknown retained/)
 registry.tokens[0]=row('a',alias('bad'))
 expect(()=>productArtifact(registry,options)).toThrow(/absent/)
 registry.tokens[0]=row('a',alias('a'))
 expect(()=>productArtifact(registry,options)).toThrow(/Circular/)
})
