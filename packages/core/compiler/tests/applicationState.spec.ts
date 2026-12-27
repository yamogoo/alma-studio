import {expect,it} from 'vitest'
import {stateContract,linkStore,type StateSchema,type StateField} from '../src/editor/workbench/product/contracts/applicationState'
import {application,applicationContract,emptySnapshot,registerScreen} from '../src/editor/workbench/product/contracts/application'
import {definition,emptyProduct,copy} from '../src/editor/workbench/product/contracts/model'
import {buildProduct} from '../src/editor/workbench/product/contracts/build'
import {pack,unpack} from '../src/editor/workbench/product/contracts/document'

const flag:StateField={id:'a',name:'active',source:{type:'boolean',initial:false}}
const fields:StateSchema={version:1,fields:[
 flag,{id:'b',name:'inactive',source:{computed:{equals:['a',false]}}},
 {id:'items',name:'rows',source:{type:'array',itemKey:'id',initial:[{id:'one'},{id:'two'}]}},
 {id:'secret',name:'password',source:{type:'string',initial:''}}
]}
it('resolves sparse patches in order, never mutates prior layers and filters captures',()=>{
 const c=stateContract(fields)
 const base=c.resolve([{field:'a',op:'set',value:true}])
 const next=c.apply(base,[{field:'a',op:'toggle'},{field:'secret',op:'set',value:'private'},
  {field:'items',op:'moveItem',from:'two',at:'one'}],'runtime')
 expect(next.values.b).toBe(true)
 expect(base.values.b).toBe(false)
 expect(next.values.items).toEqual([{id:'two'},{id:'one'}])
 expect(c.capture(next.values,base.values).map(p=>p.field)).toEqual(['a','items'])
 expect(JSON.stringify(c.diff(base.values,next.values))).not.toContain('private')
 expect(()=>c.apply(next,[{field:'b',op:'toggle'}],'runtime')).toThrow()
 expect(()=>c.resolve([{field:'secret',op:'set',value:'private'}])).toThrow()
 expect(()=>c.resolve([{field:'items',op:'insert',value:{id:'one'}}])).toThrow()
 expect(()=>c.resolve([{field:'items',op:'insert',value:{id:'three',accessToken:'private'}}])).toThrow()
})
it('supports explicit linking and stable references across renames',()=>{
 const stores={account:{success:{type:'boolean' as const,initial:true}}}
 const linked=linkStore({...flag,name:'visible'},'account','success',stores)
 expect(linked.source).toEqual({store:'account',member:'success'})
 expect(stateContract({...fields,fields:[linked,...fields.fields.slice(1)]},stores).resolve().values.b).toBe(false)
 expect(()=>linkStore(flag,'account','success',{account:{success:{type:'number',initial:1}}})).toThrow()
 expect(()=>stateContract({version:1,fields:[{...flag,source:{computed:{equals:['a',false]}}}]})).toThrow()
})
it('preserves historical documents and strips authoring data in delivery',()=>{
 const base=emptyProduct()
 const before=copy(base)
 base.definitions.main=definition('main','Main')
 base.definitions.other=definition('other','Other')
 const product=registerScreen(base,'main','account.main')
 expect(()=>registerScreen(product,'other','account.main')).toThrow()
 const app=application('demo','Demo',[product.definitions.main])
 product.applications={demo:app}
 app.scenarios=[emptySnapshot(app,'scene','Draft')]
 app.initialScenario='scene'
 expect(unpack(pack(product))).toEqual(product)
 expect(buildProduct(product).product.applications?.demo.scenarios).toEqual([])
 expect(buildProduct(product).product.applications?.demo.initialScenario).toBeUndefined()
 expect(unpack(pack(before))).toEqual(before)
 const contract=applicationContract(product,{catalog:{},variants:{},dimensions:{}},app)
 expect(()=>contract.resolve({app:'demo',snapshot:{...app.scenarios[0],schemaVersion:4}})).toThrow()
})
it('checks both model directions and rejects a write to a getter or a stale event',()=>{
 const catalog={input:{name:'Input',group:'Forms',axes:{},members:{events:['update:modelValue'],models:['modelValue'],slots:[]},
   props:{modelValue:{type:'string',input:{choices:[],scalar:'text' as const}}},outlets:{},required:[]}}
 const product=emptyProduct()
 const screen=definition('form','Form',[{id:'search',name:'Search',component:'input'}])
 screen.screenId='app.form'
 screen.facets.query={name:'query',target:'search.modelValue',scalar:'text',choices:[]}
 product.definitions.form=screen
 const app=application('example','Example',[screen])
 app.schema.fields.push({id:'q',name:'term',source:{type:'string',initial:''}})
 app.bindings.push({screen:'form',property:'query',field:'q',direction:'readWrite'})
 const verify=()=>applicationContract(product,{catalog,dimensions:{},variants:{}},app)
 expect(verify().schema.shape('q').type).toBe('string')
 catalog.input.members.events=[]
 expect(verify).toThrow(/writable/)
 catalog.input.members.events=['update:modelValue']
 app.schema.fields[0].source={type:'string',initial:'',readonly:true}
 expect(verify).toThrow(/writable/)
})
