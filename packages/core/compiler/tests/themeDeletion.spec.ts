import {it,expect} from 'vitest'
import {initialize,addTheme,editThemeStructure,authoredTheme,unboundChannels,themeChoices,normalizeEditorConfig,buildTheme,exportTokenDocument} from '../src'
import {reviewThemeDeletion,prepareThemeDeletion} from '../src/editor/themeDeletion'

it('requires compatible remaps, rejects stale plans and never mutates the reviewed input',()=>{
 const config=initialize({}).config
 const [a,b,c]=['North','South','West'].map(label=>addTheme(config,label,['light'])[0])
 const axes=config.axes!
 for(const id of [a,b]){
  editThemeStructure(config,id,{kind:'color',label:'Signal'})
  const mode=axes.appearance[id]
  mode.colorOverrides[unboundChannels(authoredTheme(axes,id)!,mode)[0]]='neutral/100'
 }
 const owner=axes.appearance[a].owner!.id
 axes.selection.appearance=a
 const scope={config,consumers:{products:[] as unknown[]}}
 const plan=reviewThemeDeletion(scope,owner)
 expect(plan.uses[0].choices).toContain(b)
 expect(plan.uses[0].choices).not.toContain(c)
 for(const target of [null,c,a])expect(()=>prepareThemeDeletion(scope,plan,{selection:target})).toThrow()
 const next=prepareThemeDeletion(scope,plan,{selection:b})
 expect(next.axes!.selection.appearance).toBe(b)
 expect(next.axes!.appearance[a]).toBeUndefined()
 expect(axes.appearance[a]).toBeDefined()
 scope.consumers.products.push({disabled:true,themeId:owner})
 expect(()=>prepareThemeDeletion(scope,plan,{selection:b})).toThrow(/changed/)
 expect(reviewThemeDeletion(scope,owner).blockers).toContain('Workspace.products.0.themeId')
})

it('allows explicit disconnection of optional selections and reopens zero themes without reseeding',()=>{
 let config=initialize({starter:'empty',platformEnabled:false}).config
 expect(reviewThemeDeletion({config},'alma').blockers.some(row=>row.includes('inherits'))).toBe(true)
 for(const owner of ['alma-frost','alma']){
  const plan=reviewThemeDeletion({config},owner)
  expect(plan.blockers).toEqual([])
  expect(plan.uses.every(use=>use.optional)).toBe(true)
  config=prepareThemeDeletion({config},plan,Object.fromEntries(plan.uses.map(use=>[use.key,null])))
 }
 const restored=normalizeEditorConfig(JSON.parse(JSON.stringify(config)))
 expect(restored.axes!.appearance).toEqual({})
 expect(restored.axes!.selection.appearance).toBe('')
 expect(()=>exportTokenDocument(restored)).toThrow(/select.*theme/i)
 expect(buildTheme(restored,'').generated.theme).toEqual([])
 expect(themeChoices(restored.axes!).length).toBeGreaterThan(0)
 const [id]=addTheme(restored,'First',['light'])
 expect(restored.axes!.selection.appearance).toBe('')
 expect(buildTheme(restored,id).generated.theme).toEqual([])
 expect(()=>exportTokenDocument(restored,{appearanceIds:[id]})).not.toThrow()
})
