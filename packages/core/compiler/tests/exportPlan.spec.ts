import {it,expect} from 'vitest'
import {initialize,readRegistry} from '../src'
import {prepareRegistry,packageEntries,buildPackage} from '../src/editor/dtcg/package'

it('lists only actual compiler artifacts and reads exactly the downloaded bytes',async()=>{
 const registry=readRegistry(initialize({}).config)
 const token=registry.tokens.find(t=>t.metadata.id==='zIndex/0')!
 const plan=prepareRegistry({...registry,tokens:[token],componentRecipes:undefined},{prefix:'alma'})
 const options={prefix:'alma',source:{scope:'test',revision:'saved',coreRevision:'pinned',modules:[],assets:[],
  accessibility:{policy:'off',failures:2,unchecked:1}}}
 const entries=packageEntries(plan,options)
 const {files,manifest}=await buildPackage(plan,options)
 expect([...entries.keys(),'manifest.json'].sort()).toEqual(Object.keys(files).sort())
 for(const [name,read] of entries)expect(read()).toBe(files[name])
 expect(manifest.source).toEqual(options.source)
 expect(JSON.parse(files['reports/preflight.json']).accessibility.failures).toBe(2)
 expect(packageEntries(plan,{prefix:'alma'}).has('reports/preflight.json')).toBe(false)
})
