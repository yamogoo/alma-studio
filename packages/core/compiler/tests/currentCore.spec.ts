import {expect,it} from 'vitest'
import {assertCurrentCore,latestCoreRevision as revision} from '@alma-tokens/tokens/recipe-facets'
import {initialize} from '../src/editor/engine/project'
import {readRegistry} from '../src/editor/dtcg/registry'
import {exportTokenDocument} from '../src/editor/tokenIo'
import {prepareImport} from '../src/editor/exportWorkspace'

it.each([revision-1,revision+1,undefined,'unknown'])('refuses mismatched draft revision %s before normalization or writes',version=>{
 const config={platform:{},foundations:{},themes:{revision:version===undefined?undefined:{version}},schemaVersion:revision,custom:{pin:'immutable'}}
 const before=structuredClone(config)
 expect(()=>initialize({revision,draft:{version:2,config}})).toThrow('Unsupported Core '+(version??'unknown')+'. This build requires Core '+revision)
 expect(()=>initialize({draft:{version:2,config}})).toThrow(/Unsupported Core/)
 expect(()=>prepareImport(JSON.stringify({config}))).toThrow(/Unsupported Core/)
 const metadata={exportVersion:'1.0.0',config}
 const sets={system:{$extensions:{'org.alma.theme-builder':metadata}}}
 expect(()=>prepareImport(JSON.stringify({sets}))).toThrow(/Unsupported Core/)
 expect(()=>assertCurrentCore(config)).toThrow()
 expect(config).toEqual(before)
})

it('creates the current preset when no revision is specified',()=>{
 expect(initialize({}).config.themes.revision?.version).toBe(revision)
})

it('round trips a current token-only project with deterministic exports',()=>{
 const {config}=initialize({revision,starter:'tokens'})
 const data=exportTokenDocument(config)
 const restored=prepareImport(data)
 const reopened=initialize({revision,draft:{version:2,config:JSON.parse(JSON.stringify(restored))}}).config
 expect(reopened.themes.revision?.version).toBe(revision)
 expect(readRegistry(reopened).tokens.length).toBeGreaterThan(0)
 expect(exportTokenDocument(structuredClone(reopened))===exportTokenDocument(structuredClone(reopened))).toBe(true)
},90000)
