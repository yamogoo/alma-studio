import {expect,it} from 'vitest'
import {assertSpacing,inlineSpacing,recipeRelations,documentRelations,dependencyIndex,initialize,readRegistry,prepareRegistry,tokenQuery,extendedDocument,stageDocument} from '../src'
import {recipeTokenProblem} from '../src/editor/recipeStyles'
import {RECIPES} from '../src/editor/tokenArchitecture'
const button=RECIPES.find(r=>r.id==='Button')!
const visible=['label','leading','trailing']
it('uses logical edges and adjacent present slots without measuring a DOM',()=>{
 const gap=inlineSpacing(button,'root','gap',visible)
 expect(gap.map(e=>[e.from.part,e.to.part])).toEqual([['leading','label'],['label','trailing']])
 expect(inlineSpacing(button,'root','gap',['label'])).toEqual([])
 expect(inlineSpacing(button,'root','paddingInlineStart',['label'])[0].to.part).toBe('label')
 expect(inlineSpacing(button,'root','paddingInlineEnd',['label'])[0].to.edge).toBe('inline-end')
 expect(()=>assertSpacing(button,'root','gap',visible,{...gap[0],to:gap[0].from})).toThrow()
 expect(()=>assertSpacing(button,'root','gap',['missing'],gap[0])).toThrow()
 expect(()=>assertSpacing(button,'root','gap',visible,{...gap[0],axis:'block' as 'inline'})).toThrow()
 expect(()=>assertSpacing(button,'label','gap',visible,gap[0])).toThrow()
})
it('keeps target identity across rebinding and selector reordering',()=>{
 const rows=(when:Record<string,string>,token:string)=>recipeRelations(button,{version:2,appearances:{light:{Button:[{when,set:{root:{height:{token}}}}]}}})
 const a=rows({size:'md',state:'hover'},'sizing/5').at(-1)!
 const b=rows({state:'hover',size:'md'},'sizing/6').at(-1)!
 expect(a.id).toBe(b.id)
 expect(a.sources).not.toEqual(b.sources)
 expect(recipeTokenProblem('color','theme/default/text/supporting/foreground','description')).toBeUndefined()
 for(const slot of ['placeholder','input'])expect(recipeTokenProblem('color','theme/default/text/supporting/foreground',slot)).toBeTruthy()
 expect(recipeTokenProblem('borderColor','theme/default/text/foreground','root')).toBeTruthy()
 expect(recipeTokenProblem('color','theme/default/item/border','label')).toBeTruthy()
})
it('preserves scoped identities, stock declaration counts and graph edges across extended export',()=>{
 const registry=readRegistry(initialize({}).config)
 const model=prepareRegistry(registry,{prefix:'alma'})
 const rows=documentRelations(model.componentRecipes)
 const graph=dependencyIndex(model.tokens,undefined,rows)
 const key='component/default/archetypes/control/size/md/height'
 const used=rows.filter(row=>row.sources.includes(key))
 expect(used.map(r=>r.owner.recipe)).toContain('Button')
 expect(graph.consumers?.get(key)?.size).toBe(used.length)
 expect(graph.relations?.size).toBe(rows.length)
 const feedback=rows.filter(r=>r.owner.recipe==='Input'&&r.sources.some(id=>id.includes('/feedback/')))
 expect(feedback.length).toBeGreaterThan(0)
 for(const row of feedback){
  if(row.sources.some(id=>id.endsWith('/foreground')))expect(row.target.part).toBe('message')
  if(row.sources.some(id=>id.endsWith('/border')))expect(['borderColor','strokeColor']).toContain(row.target.property)
 }
 const read=tokenQuery(model)
 expect(read({id:key})).toMatchObject({relations:used})
 expect(()=>read({id:key,write:true})).toThrow()
 const limited=prepareRegistry(registry,{prefix:'alma',excludedFacets:{recipe:['Button']}})
 const query=tokenQuery(limited)
 const info=query({id:key})
 if(!('relations' in info))throw Error('Missing consumers')
 expect(info.relations.some(r=>r.owner.recipe==='Button')).toBe(false)
 const document=extendedDocument(model,{})
 const staged=stageDocument(JSON.parse(JSON.stringify(document)),registry)
 expect(staged.issues).toEqual([])
 const ext=staged.document.$extensions as Record<string,{relations:{rows:typeof rows}}>
 expect(ext['org.alma.interoperability'].relations.rows.map(r=>r.id)).toEqual(rows.map(r=>r.id))
 console.log({recipes:model.componentRecipes?.recipes.length,relations:rows.length,shared:used.length,tokens:model.tokens.length})
},120000)
