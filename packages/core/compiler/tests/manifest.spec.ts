import {it,expect} from 'vitest'
import {resolveProduct,platformSettings} from '@alma-tokens/core-tokens/product'
import {applyConfiguration,buildTheme,compilePlatform,emptyProduct,initialize,normalizeEditorConfig,prepareRegistry,productRules,readRegistry,resolvePackage,tokenQuery,type PlatformContext,type PlatformManifest} from '../src'
import {generateDtcgSystemDocument} from '../src/editor/dtcgExport'
import {orderedPatches} from '../src/editor/recipeStyles'
const path='component.default.archetypes.control.size.md.height'
const core=initialize({}).config
const manifest:PlatformManifest={schemaVersion:1,id:'terminal',profiles:[
 {id:'base',version:3,target:'hmi',core:53,source:'factory',interaction:{minTargetSize:60},geometry:{[path]:{reference:'sizing.8',density:{default:'sizing.7'}}},
 restrictions:{minTargetSize:56,minimumGeometry:{[path]:12},density:['default','comfortable'],capabilities:{touch:true}}},
 {id:'terminal',version:2,target:'hmi',core:53,source:'station',extends:{id:'base',version:3},capabilities:{rotary:true},restrictions:{density:['default']}}
]}
const source:PlatformContext={name:'hmi',manifest}
it('pins inherited values, distinguishes explicit equal values, resets and keeps builds isolated',()=>{
 const snapshot=JSON.stringify(core)
 const patch={...source,geometry:{[path]:{reference:'sizing.7'}}}
 const a=compilePlatform(source,'alma',core)
 const b=compilePlatform(patch,'alma',core)
 const c=compilePlatform({...source,manifest:{...manifest,profiles:[...manifest.profiles].reverse()}},'alma',core)
 expect(c).toEqual(a)
 expect(a.context.provenance[path+'.default']).toBe('base@3.density')
 expect(b.context.provenance[path+'.default']).toBe('product')
 expect(a.context.geometry[path].default.value).toBe(b.context.geometry[path].default.value)
 expect(a.context.capabilities.rotary).toBe(true)
 expect(Object.keys(a.scopes)).toEqual(['default'])
 expect(a.context.interaction.minTargetSize).toBe(60)
 for(const name of ['desktop','web','mobile','hmi'] as const)expect(compilePlatform({name},'alma',core).context.profileId).toBe(name)
 expect(JSON.stringify(core)).toBe(snapshot)
},60000)
it('enforces constraints on effective values, including disabled modules and invalid parent chains',()=>{
 const attempt=(patch:Partial<PlatformContext>)=>()=>compilePlatform({...source,...patch},'alma',core)
 expect(attempt({interaction:{minTargetSize:40}})).toThrow(/minimum/)
 expect(attempt({geometry:{[path]:{reference:'sizing.1'}}})).toThrow(/Mandatory geometry/)
 expect(attempt({capabilities:{touch:false}})).toThrow(/Mandatory capability|pointing/)
 for(const change of [{core:52},{target:'desktop'},{capabilities:{ghost:true}},{extends:{id:'terminal',version:2}},
   {restrictions:{density:['wide']}},{restrictions:{state:['none']}},{schema:2},{extends:{id:'base',version:4}}]){
  const broken=structuredClone(manifest)
  Object.assign(broken.profiles[0],change)
  expect(attempt({manifest:broken})).toThrow()
 }
 const disabled=initialize({starter:'empty',platformEnabled:false}).config
 expect(()=>applyConfiguration(disabled,{platform:source})).toThrow(/enable Platform/)
 expect(platformSettings(source).settings.geometry?.[path].reference).toBe('sizing.8')
},30000)
it('round trips a single target through Studio, registry, rules, query, system and package',()=>{
 const config=applyConfiguration(core,{platform:source})
 const reopened=normalizeEditorConfig(JSON.parse(JSON.stringify(config)))
 expect(reopened.platform.context).toEqual(source)
 const preview=buildTheme(reopened,'light').generated
 const data=productRules(reopened,preview,emptyProduct())
 const before=JSON.stringify(data)
 expect(resolveProduct(data,{viewport:720}).components.Button.minimum).toBe(60)
 expect(()=>resolveProduct(data,{viewport:720,density:'compact'})).toThrow(/density/)
 expect(()=>resolveProduct(data,{viewport:720,platform:'mobile'})).toThrow(/separate build/)
 expect(JSON.stringify(data)).toBe(before)
 const registry=readRegistry(reopened,'oklch',{appearanceIds:['light','dark']})
 expect(registry.axes.platform.contexts).toEqual(['hmi'])
 expect(registry.axes.density.contexts).toEqual(['default'])
 const prepared=prepareRegistry(registry,{prefix:'alma'})
 expect(tokenQuery(prepared)({})).toMatchObject({target:{platform:'hmi',classicRevision:53,profile:{id:'terminal',version:2}}})
 expect(()=>resolvePackage(prepared,{density:'compact'})).toThrow(/Unsupported/)
 for(const appearance of ['light','dark'])expect(resolvePackage(prepared,{appearance,platform:'hmi',density:'default'})).toBeDefined()
 const invalid=structuredClone(reopened)
 invalid.components.recipeOverrides={version:2,appearances:{light:{Button:[{when:{size:'md'},set:{root:{height:'2px'}}}]}}}
 expect(()=>readRegistry(invalid)).toThrow(/Mandatory geometry/)
 const system=generateDtcgSystemDocument(reopened)
 expect(system.modifiers).not.toHaveProperty('platform')
 expect(system.modifiers).not.toHaveProperty('density')
},120000)
it('orders sparse patches by implication and rejects incomparable writes to the same field',()=>{
 const rule=(when:Record<string,string>)=>({when,set:{root:{height:'40px'}}})
 const a=rule({size:'md'}),b=rule({intent:'action'}),c=rule({...a.when,...b.when})
 expect(orderedPatches([c,a])).toEqual([a,c])
 expect(()=>orderedPatches([a,b])).toThrow(/Ambiguous.*height/)
 expect(orderedPatches([c,a,b]).at(-1)).toEqual(c)
})
