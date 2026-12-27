import {it,expect} from 'vitest'
import {emptyProduct,definition,type Product} from '../src/editor/workbench/product/contracts/model'
import {localeChain,localeContext,localizationIssues,translationResources,type Localization} from '../src/editor/workbench/product/contracts/localization'
import {buildProduct} from '../src/editor/workbench/product/contracts/build'
import {pack,unpack} from '../src/editor/workbench/product/contracts/document'
const ctx={catalog:{button:{name:'Button',group:'Actions',axes:{disabled:{choices:[true,false]}},outlets:{},required:[]}},dimensions:{},variants:{}}
function fixture(){
 const product:Product=emptyProduct()
 product.definitions.main=definition('main','Main',[{id:'go',name:'Go',component:'button',label:'Weiter'}])
 const l:Localization={defaultLocale:'base',missing:'fallback',
  locales:{base:{id:'base',tag:'de',name:'Deutsch',enabled:true},he:{id:'he',tag:'he',name:'עברית',enabled:true,fallback:'base'}},
  bindings:{main:{'go.label':{kind:'translation',entry:'next'}}},
  entries:{next:{id:'next',key:'nav.next',values:{base:'Weiter',he:'הבא'},notes:'Private'}}}
 product.localization=l
 return {product,l}
}
it('preserves optional registry identity and separates context, locale direction and author notes',()=>{
 const {product,l}=fixture()
 expect(localeChain(l,'he')).toEqual(['he','base'])
 expect(localeContext(l,{locale:'he'}).environment['env.system.direction']).toBe('rtl')
 expect(localeContext(l).dir).toBe('ltr')
 expect(unpack(pack(product))).toEqual(product)
 expect(localizationIssues(product,ctx)).toEqual([])
 l.entries.next.key='menu.forward'
 expect(translationResources(l,'base')).toEqual({menu:{forward:'Weiter'}})
 const build=buildProduct(product)
 expect(build.graph.main).toContain('main/go.label')
 expect(build.product.localization?.entries.next.notes).toBeUndefined()
 expect(l.entries.next.notes).toBe('Private')
 expect(buildProduct(emptyProduct()).product.localization).toBeUndefined()
})
it('diagnoses invalid locale metadata, broken bindings, conflicts and incompatible targets',()=>{
 for(const mutate of [(l:Localization)=>l.locales.he.tag='not_a_tag',(l:Localization)=>l.locales.base.fallback='he',
  (l:Localization)=>l.locales.base.enabled=false,(l:Localization)=>l.locales.he.tag='de',
  (l:Localization)=>delete l.entries.next,(l:Localization)=>l.bindings.main['go.disabled']=l.bindings.main['go.label'],
  (l:Localization)=>l.entries.next.key='constructor.bad',(l:Localization)=>l.entries.next.parameters={n:{type:'number'}}]){
  const {product,l}=fixture()
  mutate(l)
  expect(localizationIssues(product,ctx).some(i=>!i.warning)).toBe(true)
 }
})
