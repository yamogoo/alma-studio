import {expect,it} from 'vitest'
import {initialize,compilePlatform,readRegistry} from '../src'
import {geometryRoot,enableAxis,moveOption,attachOption,renameOption,geometryPath} from '../src/editor/themeFacets'
import {reviewFacetOption} from '../src/editor/themeRemoval'

it('projects explicit density changes only onto the selected Geometry coordinates and protects local Platform users',()=>{
 const {config}=initialize({revision:51})
 const owner=geometryRoot+'control'
 const axis='variant-intent'
 enableAxis(config,owner,axis,'Intent')
 const variant=attachOption(config,owner,axis,'Dense','')
 const base=owner+'/size/md/height'
 const local=geometryPath(owner,base,variant)
 const path=local.replaceAll('/','.')
 const platform={name:'desktop' as const,geometry:{[path]:{density:{default:'sizing.8'}}}}
 const inherited=compilePlatform({name:'desktop'},'alma',config).context.geometry[path]!
 const project=()=>compilePlatform(platform,'alma',config).context.geometry[path]!
 const projected=project()
 expect(projected.default.reference).toBe('sizing.8')
 for(const mode of ['compact','comfortable'] as const)expect(projected[mode]).toEqual(inherited[mode])
 renameOption(config,owner,axis,'dense','Dense controls')
 expect(project()).toEqual(projected)
 const review=reviewFacetOption({config,owner,axis,key:'dense',action:'delete',consumers:[{platform}]})
 expect(review.candidate).toBeUndefined()
 expect(review.conflicts.join(' ')).toContain('ProductDS')
 expect(readRegistry(config).tokens.some(t=>t.metadata.id===local)).toBe(true)
},60000)

it('projects new elements and channels from the registered records and resets to the latest shared source',()=>{
 const {config}=initialize({revision:51})
 const owner=geometryRoot+'control'
 const source=owner+'/leading/size/md/gap'
 const other=owner+'/trailing/size/md/gap'
 config.components.overrides.push({id:source,reference:'spacing/3',origin:'user'},{id:other,reference:'spacing/4',origin:'user'})
 enableAxis(config,owner,'variant-intent','Intent')
 const variant=attachOption(config,owner,'variant-intent','Dense','')
 const key=(id:string)=>geometryPath(owner,id,variant).replaceAll('/','.')
 const binding={reference:'spacing.3',density:{compact:'spacing.2'}}
 const build=(geometry={})=>compilePlatform({name:'desktop',geometry},'alma',config).context.geometry
 const baseline=build()
 const override={[key(source)]:binding}
 const active=build(override)
 expect(active[key(source)]!.default.value).toBe(baseline[key(source)]!.default.value)
 expect(active[key(other)]).toEqual(baseline[key(other)])
 config.components.overrides.find(r=>r.id===source)!.reference='spacing/5'
 const changed=build(override)
 expect(changed[key(source)]).toEqual(active[key(source)])
 expect(build()[key(source)]!.default.value).not.toBe(changed[key(source)]!.default.value)
 expect(override[key(source)]).toEqual(binding)
},60000)

it('reapplies dormant Platform data to an extended Geometry schema by path after reordering',()=>{
 const {config}=initialize({revision:51})
 // Panel is registered in SIZE_OWNERS but has no stock rows in this preset.
 const owner=geometryRoot+'panel'
 const axis='variant-placement'
 const path=owner+'/handle/size/xs/height'
 config.components.overrides.push({id:path,reference:'sizing/6',origin:'user'})
 enableAxis(config,owner,axis,'Placement')
 const top=attachOption(config,owner,axis,'Top','')
 attachOption(config,owner,axis,'Bottom','')
 const key=geometryPath(owner,path,top).replaceAll('/','.')
 const platform={name:'desktop' as const,geometry:{[key]:{density:{comfortable:'sizing.8'}}}}
 const saved=JSON.stringify(platform)
 const before=compilePlatform(platform,'alma',config).context.geometry[key]!
 const off=compilePlatform({name:'desktop'},'alma',config).context.geometry
 expect(off[key]!.comfortable.value).not.toEqual(before.comfortable.value)
 expect(before.default).toEqual(off[key]!.default)
 expect(before.compact).toEqual(off[key]!.compact)
 renameOption(config,owner,axis,'top','Above')
 moveOption(config,owner,axis,'top',1)
 config.components.overrides.push({id:owner+'/handle/size/xs/gap',reference:'spacing/3',origin:'user'},
  {id:owner+'/handle/size/xxl/height',reference:'sizing/9',origin:'user'})
 const restored=compilePlatform(JSON.parse(saved),'alma',config).context.geometry
 expect(restored[key]).toEqual(before)
 expect(restored[key.replace('xs.height','xxl.height')]!.default.value).toBeGreaterThan(before.default.value)
 expect(restored[key.replace('.height','.gap')]!.default.value).toBeGreaterThan(0)
 expect(JSON.stringify(platform)).toBe(saved)
 const review=reviewFacetOption({config,owner,axis,key:'top',action:'delete',consumers:[{platform:JSON.parse(saved)}]})
 expect(review.conflicts.join(' ')).toContain('ProductDS')
 expect(review.candidate).toBeUndefined()
},60000)
