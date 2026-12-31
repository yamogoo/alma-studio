import {it,expect} from 'vitest'
import {initialize,platformAlignment,prepareRegistry,readRegistry,applyConfiguration,productArtifact,tokenQuery} from '../src'
it('compares isolated builds and distinguishes adaptation, scope and unavailable contexts',()=>{
 const {config}=initialize({})
 const raw=JSON.stringify(config)
 const desktop=readRegistry(applyConfiguration(config,{platform:{name:'desktop'}}))
 const hmi=readRegistry(applyConfiguration(config,{platform:{name:'hmi',manifest:{schemaVersion:1,id:'counter',profiles:[
   {id:'counter',core:53,version:1,target:'hmi',source:'Kitchen',rationale:'Gloves',
    interaction:{minTargetSize:60},restrictions:{density:['default']}}
 ]}}}))
 const left=prepareRegistry(desktop,{prefix:'alma'}),right=prepareRegistry(hmi,{prefix:'alma'})
 const start=performance.now()
 const report=platformAlignment(left,right,{density:'default',appearance:'light'})
 if(!('counts' in report))throw Error(report.reason)
 console.log('Alignment ms',performance.now()-start,report.status,report.counts)
 expect(report.counts?.adapted).toBeGreaterThan(0)
 expect(report.counts?.unsupported).toBeGreaterThan(0)
 expect(report.counts?.missing).toBe(0)
 expect(report.counts?.same).toBeGreaterThan(0)
 expect(report.right.target?.profile?.rationale).toBe('Gloves')
 expect(report.rows?.find(row=>row.canonicalId==='platform/interaction/minTargetSize')?.after?.resolved).toEqual({value:60,unit:'px'})
 expect(platformAlignment(left,right,{density:'comfortable'}).status).toBe('unsupported')
 expect(platformAlignment(left,{...right,registry:{...hmi,coreVersion:52}}).status).toBe('incompatible')
 const scoped=productArtifact({...hmi,componentRecipes:hmi.componentRecipes?.filter(r=>r.id==='Button')},{mode:'optimized'})
 const subset=prepareRegistry(scoped.registry,{prefix:'alma'})
 const missing=hmi.tokens.find(t=>!subset.names.byId.has(t.metadata.id))!.metadata.id
 expect(()=>tokenQuery(subset)({id:missing})).toThrow(/scope/)
 expect(platformAlignment(right,subset).status).toBe('missing')
 expect(right.tokens.length).toBeGreaterThan(subset.tokens.length)
 expect(JSON.stringify(config)).toBe(raw)
},120000)
