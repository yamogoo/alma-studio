import {it,expect} from 'vitest'
import {initialize,compileThemeOverrides,changeCustomRole,channelInventory,readRegistry,prepareRegistry,stageDocument,extendedDocument} from '../src'
import {addElement,createArchetype,removeElement} from '../src/editor/themeDefinitions'
import {reviewThemeRemoval} from '../src/editor/themeRemoval'
import {treeRoot} from '../src/editor/themeTree'
import {checkConsumers} from '../src/editor/productConsumers'
const pin={revisionId:'current',version:'1.0.0'}
function fixture(){
 const {config}=initialize({})
 const owner=createArchetype(config,'Rail')
 const thumb=addElement(config,owner,'Thumb',['background','border'],'neutral/100')
 const ink=thumb+'/background'
 const role=config.themes.extended.roles.find(r=>r.path==='rail/thumb')!
 const key='color.extension.rail.thumb.background'
 const overrides={extends:{tokens:{'brand.ink':{path:key}}}}
 const directory=[{id:treeRoot,label:'Root',tokens:[owner]}]
 return {config,owner,thumb,ink,key,role,overrides,directory}
}
it('guards actual extension references and ignores inert author text and unrelated pins',()=>{
 const {config,owner,thumb,ink,overrides,directory}=fixture()
 const active={coreDependency:pin,overrides}
 const typed={kind:'core-consumers',pin,products:[active]}
 const label={coreDependency:pin,brand:{label:ink,description:ink,metadata:{example:ink}}}
 const other={...active,coreDependency:{...pin,revisionId:'other'}}
 expect(()=>removeElement(config,thumb,typed)).toThrow(/ProductDS/)
 expect(()=>removeElement(config,thumb,{unknown:ink})).toThrow(/ProductDS/)
 expect(()=>checkConsumers([ink],{kind:'core-consumers',pin,products:[other,label]})).not.toThrow()
 const product=compileThemeOverrides(config,pin,overrides)
 expect(product.tokensCss).toContain('var(--alma-color-extension-rail-thumb-background)')
 const review=(consumers:unknown)=>reviewThemeRemoval({config,directory,id:owner,consumers})
 expect(review(typed).conflicts.join()).toContain('ProductDS')
 expect(review([label]).conflicts).toEqual([])
 const removed=removeElement(config,thumb,[label])
 const next=initialize({draft:{version:2,config:JSON.parse(JSON.stringify(removed))}}).config
 expect(()=>compileThemeOverrides(next,pin,overrides)).toThrow(/retired/)
 const previous=JSON.stringify(next)
 expect(()=>addElement(next,owner,'Thumb',['background'],'neutral/100')).toThrow(/Retired/)
 expect(JSON.stringify(next)).toBe(previous)
},120000)
it('validates authored lifecycle without changing historical pins',()=>{
 const {config,role}=fixture()
 const {background:a,border:b}=role.channelIds!
 const lifecycle=config.themes.extended.channelLifecycle={[a]:{introduced:53,deprecated:53,replacement:a,rationale:'Review'}}
 expect(()=>channelInventory(config)).toThrow(/cycle/)
 lifecycle[a].replacement=b
 expect(()=>channelInventory(config)).toThrow(/incompatible/)
 lifecycle[a].replacement='missing'
 expect(()=>channelInventory(config)).toThrow(/Missing/)
})

import {semanticChanges,tokenQuery,semanticId} from '../src'
import {buildDiff} from '../src/editor/dtcg/package'
import {newRole} from '../src/editor/themeTokens'
const modelOf=(config:ReturnType<typeof fixture>['config'])=>prepareRegistry(readRegistry(config),{prefix:'alma'})
it('distinguishes renamed channels from replacement, including an independently reused key',async()=>{
 const {config}=initialize({})
 const role=newRole('rail/thumb','Thumbnail')
 config.themes.extended.roles.push(role)
 const path='themes/extends/rail/thumb/background'
 const id=role.id+':background'
 config.themes.extended.channelLifecycle={[id]:{introduced:53,rationale:'Primary grip'}}
 const before=modelOf(config)
 const doc=extendedDocument(before,{})
 const next=changeCustomRole(config,role.id,{path:'rail/grip'})
 const after=modelOf(initialize({draft:{version:2,config:JSON.parse(JSON.stringify(next))}}).config)
 const canonicalId=semanticId(before.registry,path)
 const inspect=tokenQuery(after)
 expect(inspect({canonicalId})).toMatchObject({path:'alma.color.extension.rail.grip.background',canonicalId,lifecycle:{rationale:'Primary grip'}})
 expect(()=>inspect({path:'alma.color.extension.rail.thumb.background'})).toThrow(/scope/)
 expect(()=>inspect({id:path})).toThrow(/scope/)
 const exported=extendedDocument(after,{})
 const diff=await buildDiff(exported,doc)
 expect(diff.metadata.semantic?.tokens).toContainEqual(expect.objectContaining({id:canonicalId,changes:['renamed']}))
 expect(stageDocument(doc,after.registry).issues.join()).toContain('Explicit mapping')
 const recreated=structuredClone(config)
 recreated.themes.extended.roles[0].id='other'
 delete recreated.themes.extended.channelLifecycle
 const other=modelOf(recreated)
 expect(stageDocument(doc,other.registry).issues.join()).toContain('Explicit mapping')
 expect(()=>tokenQuery(other)({canonicalId})).toThrow(/scope/)
 expect(semanticChanges(doc,extendedDocument(other,{}))?.tokens?.map(t=>t.changes[0]).sort()).toEqual(['added','removed'])
 expect(extendedDocument(before,{})).toEqual(doc)
},120000)

it('pages effective and authored decisions separately and detects equal-value rebindings',()=>{
 const {config,owner,thumb,ink,key,overrides}=fixture()
 const border=addElement(config,owner,'Grip',['background'],'neutral/100')+'/background'
 const target='theme/default/archetypes/icon/primary/foreground'
 config.themes.revision!.relative={[target]:{light:{mode:'manual',ref:ink}}}
 config.components.recipeOverrides={version:1,appearances:{light:{Button:[{when:{size:'md'},set:{root:{color:{token:ink}}}}]}}}
 const original=modelOf(config)
 const query=tokenQuery(original)
 const filter={kind:'relations',component:'Button',part:'root',property:'color'}
 expect(query({filter:{...filter,view:'resolved',selection:{size:'md'}}})).toMatchObject({total:1,rows:[{origin:'override',sources:[ink]}]})
 expect(query({filter:{...filter,view:'resolved',selection:{size:'sm'}}})).toMatchObject({total:1})
 expect(query({filter:{...filter,limit:1}})).toMatchObject({rows:[expect.anything()]})
 expect(query({filter:{kind:'tokens',source:ink,layer:'archetype'}})).toMatchObject({rows:expect.arrayContaining([expect.objectContaining({id:target})])})
 const started=performance.now()
 for(let n=0;n<100;n++)query({id:ink})
 console.log('100 scoped reads ms',performance.now()-started)
 const page=query({filter:{kind:'tokens',limit:2}})
 expect(page).toEqual(query({filter:{kind:'tokens',limit:2}}))
 expect(page).not.toEqual(query({filter:{kind:'tokens',offset:1,limit:2}}))
 for(const invalid of [{...filter,selection:{size:'ghost'},view:'resolved'},{kind:'tokens',limit:101},{kind:'tokens',where:'x'},{kind:'tokens',source:'outside'}])
  expect(()=>query({filter:invalid})).toThrow()
 expect(compileThemeOverrides(config,pin,overrides).bindings).toContainEqual({target:'brand.ink',id:ink,path:key,canonicalId:semanticId(original.registry,ink)})
 const baseline=extendedDocument(original,{})
 config.themes.revision!.relative![target].light!.ref=border
 config.components.recipeOverrides.appearances.light.Button[0].set.root.color={token:thumb+'/border'}
 expect(()=>modelOf(config)).toThrow(/foreground/)
 config.components.recipeOverrides.appearances.light.Button[0].set.root.color={token:border}
 const next=modelOf(config)
 const diff=semanticChanges(baseline,extendedDocument(next,{}))!
 expect(diff.recipes).toContainEqual(expect.objectContaining({change:'rebound',from:[ink],to:[border]}))
 expect(diff.tokens).toContainEqual(expect.objectContaining({id:target,changes:expect.arrayContaining(['rebound'])}))
 expect(tokenQuery(next)({id:target})).toMatchObject({resolved:(query({id:target}) as any).resolved})
},120000)
