import {expect,it} from 'vitest'
import {extendedDocument,initialize,prepareRegistry,readRegistry,resolvePackage,stageDocument,tokenQuery,tokenQueryTool,typeCatalog} from '../src'
import {flatten,stableJson} from '../src/editor/dtcg/graph'
import {validateDocument} from '../src/editor/dtcg/validator'
import {EXTENSION,type Registry} from '../src/editor/dtcg/types'

it('checks extended round trips against the selected contract and exposes scoped read-only MCP queries',()=>{
 const registry=readRegistry(initialize({revision:45}).config)
 const model=prepareRegistry(registry,{prefix:'alma'})
 const context={appearance:registry.axes.appearance.contexts.at(-1)!}
 const before=stableJson(resolvePackage(model,context))
 const document=extendedDocument(model,context)
 expect(validateDocument(document)).toEqual([])
 expect(stableJson(resolvePackage(model,context))).toBe(before)
 const staged=stageDocument(JSON.parse(stableJson(document)),registry)
 expect(staged.issues.slice(0,5)).toEqual([])
 expect(staged.rows.length).toBe(registry.tokens.length)
 expect(stableJson(staged.document)).toBe(stableJson(document))
 const row=staged.rows.find(t=>t.mapping?.semanticType==='opacity')!
 const query=tokenQuery(model,context)
 expect(tokenQueryTool.annotations.readOnlyHint).toBe(true)
 expect(query({})).toMatchObject({types:typeCatalog()})
 expect(query({id:row.mapping!.id})).toMatchObject({semanticType:'opacity',resolved:row.resolved,authored:row.authored})
 const linked=staged.rows.find(t=>typeof t.authored==='string'&&t.authored.startsWith('{'))!
 const result=query({id:linked.mapping!.id})
 if(!('dependencies' in result))throw Error('Expected token result')
 expect(result.dependencies!.length).toBeGreaterThan(0)
 expect(query({id:result.dependencies![0]})).toMatchObject({dependents:expect.arrayContaining([linked.mapping!.id])})
 result.metadata.owner='tamper'
 expect(query({id:linked.mapping!.id})).toMatchObject({metadata:{owner:linked.mapping!.owner}})
 expect(()=>query({write:true})).toThrow()
 expect(()=>query({id:'missing'})).toThrow()
 const meta=flatten(document).get(row.path)!.$extensions![EXTENSION] as Record<string,unknown>
 const manifest=(document.$extensions as Record<string,{resources:{assetReference:string[]}}>)['org.alma.interoperability']
 manifest.resources.assetReference.push('missing')
 expect(stageDocument(document,registry).issues).toContain('Unavailable assetReference · missing')
 const bad={...model,tokens:model.tokens.map(t=>t.metadata.id===row.mapping!.id?{...t,semanticType:'motionReference' as const}:t)}
 expect(()=>extendedDocument(bad,context)).toThrow(/Cannot export motionReference/)
 meta.semanticType='sizing'
 expect(stageDocument(document,registry).rows.find(t=>t.path===row.path)?.mapping).toBeUndefined()
},120000)

it('stages inherited native aliases and composites without inventing owners',()=>{
 const registry={tokens:[]} as unknown as Registry
 const color={colorSpace:'srgb',components:[0,0,0]}
 const doc={scale:{$type:'number',opacity:{$value:1},alias:{$value:'{scale.opacity}'}},
  gradient:{$type:'gradient',$value:[{color,position:0},{color,position:1}]},
  $extensions:{'org.example':{keep:true}}}
 const result=stageDocument(doc,registry)
 expect(result.rows[1]).toMatchObject({type:'number',authored:'{scale.opacity}',resolved:1})
 expect(result.issues).toHaveLength(3)
 expect(result.document).toEqual(doc)
 expect(()=>stageDocument({bad:{$type:'number',$value:'{bad}'}},registry)).toThrow()
 expect(()=>stageDocument({bad:{$type:'gradient',$value:[{}]}},registry)).toThrow()
 expect(()=>stageDocument({bad:{$type:'shaderReference',$value:'unknown'}},registry)).toThrow()
 const types=typeCatalog()
 expect(types.find(t=>t.id==='shaderReference')).toMatchObject({editor:'resourcePicker',dtcg:'manifest'})
 expect(types.find(t=>t.id==='opacity')).toMatchObject({max:1,editor:'opacity',dtcg:'number'})
})
