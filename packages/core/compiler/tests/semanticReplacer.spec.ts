import {beforeAll, expect,it} from 'vitest'
import {initialize,buttonIntents,commitRoleChanges,configurationRoles,emptyProduct,generateTokenDocument,
  normalizeEditorConfig,readRegistry,registryStylesheet,reviewRoleChanges,type RoleChange,type RoleScope} from '../src'
import {productDelivery,productRules} from '../src/editor/workbench/product/contracts/productRules'
import {buildTheme} from '../src/editor/engine/theme'
import {metaColors,saveKeyColors} from '../src/editor/metaColors'
import {adaptiveSelect} from '@alma-tokens/core-tokens/product'

let scope:RoleScope
let customId:string
beforeAll(()=>{
 const {config}=initialize({})
 customId=config.colors.sources.find(s=>s.role.toLowerCase()==='custom')!.id
 const meta=metaColors(config)
 if(!meta.some(row=>row.name==='custom'))saveKeyColors(config,[...meta,{name:'custom',light:'custom/500',dark:'custom/400'}])
 config.themes.extended.archetypes={cardSurface:[
   {operation:'add',id:'intent-featured',name:'featured',base:'neutral',roleRef:customId}
 ]}
 const product=emptyProduct()
 product.responsive=adaptiveSelect()
 product.intents={button:{supported:['accent','danger'],defaultIntent:'accent'}}
 scope={config,products:[product]}
},60000)

it('requires explicit destinations for removals, and protects required roles',()=>{
 const review=(op:RoleChange)=>reviewRoleChanges(scope,[op])
 expect(review({id:customId,remove:true}).conflicts.join()).toMatch(/replacement/)
 for(const id of ['neutral','action']){
   expect(review({id,remove:true,replacement:'accent'}).conflicts.join()).toMatch(/Mandatory/)
   expect(review({id,rename:'other'}).candidate).toBeUndefined()
 }
 expect(review({id:'danger',rename:'success'}).conflicts.join()).toMatch(/Duplicate/)
 expect(review({id:'danger',rename:'none'}).candidate).toBeUndefined()
 expect(review({id:'action',remove:true,replacement:'action'}).candidate).toBeUndefined()
})

it('migrates only a reviewed revision and validates a portable control, input and card export',()=>{
 const original=structuredClone(scope)
 const plan=reviewRoleChanges(scope,[{id:customId,rename:'brand'}])
 expect(scope).toEqual(original)
 expect(plan.conflicts).toEqual([])
 const stale=structuredClone(scope)
 stale.config.colors.sources[0].hex='#000000'
 expect(()=>commitRoleChanges(stale,plan)).toThrow(/Revision/)
 const {next,undo}=commitRoleChanges(scope,plan)
 expect(undo).toEqual(original)
 const config=normalizeEditorConfig(JSON.parse(JSON.stringify(next.config)))
 expect([...configurationRoles(config)].sort()).toEqual([...configurationRoles(scope.config)].map(name=>name==='custom'?'brand':name).sort())
 expect(config.colors.sources.find(row=>row.id===customId)?.role).toBe('brand')
 const product=next.products![0]
 expect(buttonIntents(config,product.intents!.button).names).toEqual(['accent','danger'])
 const d=generateTokenDocument(config)
 expect(d.issues.filter(i=>i.severity==='error')).toEqual([])
 expect(config.themes.extended.archetypes!.cardSurface![0]).toMatchObject({id:'intent-featured',roleRef:customId})
 expect(d.theme.some(t=>t.id.includes('/cardSurface/intent/featured/')&&t.light.colorRef?.startsWith('brand/'))).toBe(true)
 expect(d.theme.some(t=>t.id.includes('/controlSurface/intent/action/'))).toBe(true)
 expect(d.theme.filter(row=>row.id.includes('/inputSurface/intent/neutral/')).length).toBeGreaterThan(0)
 const registry=readRegistry(config)
 expect(registryStylesheet(registry,{prefix:'alma'},'css')).toContain('brand')
 const {generated}=buildTheme(config,'light')
 const rules=productRules(config,generated,product)
 expect(rules.version).toBe(2)
 expect(rules.core).toBe(51)
 expect(rules.recipes.Button.facets.intent).toEqual(['accent','danger'])
 expect(rules.recipes.Button.facets.prominence).toBeUndefined()
 const delivery=productDelivery(rules,{viewport:1024,container:320,pointer:true,touch:true,keyboard:true,supported:['Sheet','Popover']},config)
 for(const item of Object.values(delivery.result.components))for(const source of Object.values(item.paint))
   expect(delivery.theme.paint).toHaveProperty([source])
},90000)

it('preserves a renamed custom role and protects mandatory roles on reopen',()=>{
 const {config}=initialize({})
 const source=config.colors.sources.find(s=>s.role.toLowerCase()==='custom')!
 expect(reviewRoleChanges({config},[{id:'action',remove:true,replacement:'accent'}]).conflicts.join()).toContain('Mandatory')
 const change=[{id:source.id,rename:'brand'}]
 const plan=reviewRoleChanges({config,products:[emptyProduct()]},change)
 expect(plan.conflicts).toEqual([])
 const reopened=initialize({draft:{version:2,config:structuredClone(plan.candidate!.config)}}).config
 const roles=configurationRoles(reopened)
 expect(roles.has('brand')).toBe(true)
 expect(roles.has('custom')).toBe(false)
 expect(reopened.colors.sources.find(row=>row.id===source.id)?.role).toBe('brand')
 expect(generateTokenDocument(reopened).issues.filter(row=>row.severity==='error')).toEqual([])
},90000)
