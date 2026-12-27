import {it,expect} from 'vitest'
import {definition,emptyProduct,type Context,type Definition} from '../src/editor/workbench/product/contracts/model'
import {instructions,validate,pack,unpack} from '../src/editor/workbench/product/contracts/document'
import {resolve} from '../src/editor/workbench/product/contracts/resolve'
import {dependencies} from '../src/editor/workbench/product/contracts/rules'
const ctx:Context={catalog:{button:{name:'Button',group:'Actions',axes:{disabled:{choices:[true,false],initial:false}},outlets:{},required:[]}},variants:{},dimensions:{}}
function setup(){
 const product=emptyProduct()
 const d:Definition=definition('save','Save',[{id:'root',name:'Save',label:'Save',component:'button'}])
 d.facets.busy={name:'busy',choices:[true,false],target:'root.disabled'}
 d.usages=[{id:'normal',title:'Normal',purpose:'Submit',examples:[{id:'save1',definitionId:d.id,call:{props:{busy:false}}}],discouraged:'Use once'}]
 product.definitions[d.id]=d
 return {product,d}
}
it('keeps linked examples and advisory prose separate from executable constraints',()=>{
 const {product,d}=setup()
 expect(validate(product,ctx)).toEqual([])
 expect(instructions(product,ctx,d).markdown).toContain('Use once')
 const usage=d.usages![0]
 usage.forbidden={equals:['busy',true]}
 expect(resolve(product,ctx,d.id,{props:{busy:true}}).issues.map(i=>i.code)).toContain('USAGE_FORBIDDEN')
 expect(dependencies(d,'busy')).toContain('usage/normal')
 usage.when={equals:['busy',false]}
 expect(resolve(product,ctx,d.id,{props:{busy:true}}).issues).toEqual([])
 usage.required={equals:['busy',true]}
 expect(validate(product,ctx).some(i=>i.code==='USAGE_REQUIRED')).toBe(true)
})
it('resolves referenced definitions on every validation, rejects dangling examples and hides private docs',()=>{
 const {product,d}=setup()
 d.usages![0].published=false
 expect(instructions(product,ctx,d).markdown).not.toContain('Use once')
 expect(unpack(pack(product))).toEqual(product)
 d.usages![0].examples[0].definitionId='missing'
 expect(validate(product,ctx).some(i=>i.code==='USAGE_REFERENCE')).toBe(true)
})
