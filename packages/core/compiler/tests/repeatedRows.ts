import {definition,emptyProduct,type Call,type Context,type Part} from '../src/editor/workbench/product/contracts/model'

const flag={choices:[true,false],initial:false}
const intent={choices:['neutral','accent'],initial:'neutral'}
export const context:Context={dimensions:{},variants:{},catalog:{
  container:{name:'Container',group:'Layout',axes:{},passesThemes:true,outlets:{default:['button']},required:[]},
  button:{name:'Button',group:'Actions',required:[],outlets:{},axes:{
    intent,selected:flag,focused:flag,expanded:flag,state:{choices:['default','focused','selected'],initial:'default'},
    size:{choices:['sm','md'],initial:'md'},
  }},
  input:{name:'Input',group:'Forms',required:[],axes:{},outlets:{},
    members:{events:['update:modelValue'],models:['modelValue'],slots:[]},
    props:{modelValue:{type:'string',input:{choices:[],scalar:'text'}}}},
}}
export function collection(count:number){
  const p=emptyProduct()
  const row=p.definitions.row=definition('row','Row',[
    {id:'host',component:'container',name:'Host'},
    {id:'action',component:'button',name:'Action',label:'Select',identity:{id:'select'}},
  ])
  row.slots=[{id:'body',owner:'host',outlet:'default',name:'content',min:0,max:1,
    accept:[{component:'button',variants:'all'}],fallback:['action']}]
  row.facets={
    tone:{name:'color',choices:intent.choices,target:'action.intent'},
    chosen:{...flag,name:'selected',state:true},
    focus:{...flag,name:'focused'},
    open:{...flag,name:'expanded',state:true},
    active:{name:'active',choices:flag.choices,compute:{branches:[
      {id:'choose',if:{equals:['chosen',true]},then:true}],else:false}},
  }
  row.bindings={'action.selected':{source:'active'},'action.expanded':{source:'open'}}
  row.projections={focusAction:{source:'focus',target:'action.focused',value:true}}
  row.variantOverrides={'action.state':{source:'chosen',map:[{from:true,to:'selected'}]}}
  p.defaults.button={intent:'neutral'}
  p.overrides.row={'action.size':'sm'}
  row.locks={'action.size':'value'}
  let call:Call={}
  for(let depth=3;depth>=0;--depth){
    const parts:Part[]=[]
    const children:Call['children']={}
    for(let i=depth;i<count;i+=4){
      const id='row'+i
      parts.push({id,component:'row',name:id,settings:{focus:i===1,tone:i===0?'accent':'neutral'}})
      children[id]={state:{chosen:i===0,open:i===2}}
    }
    if(depth<3){
      parts.push({id:'nested',component:'group'+(depth+1),name:'Nested'})
      children.nested={children:call.children}
    }
    p.definitions['group'+depth]=definition('group'+depth,'Group '+depth,parts)
    call={children}
  }
  return {p,call}
}

export function controlled(){
  const p=emptyProduct()
  const d=p.definitions.search=definition('search','Search',[{id:'field',name:'Field',label:'Search',component:'input'}])
  d.communication={fields:{query:{kind:'state',name:'Query',choices:[],scalar:'text',initial:'',exposed:true}}}
  d.bindings={'field.modelValue':{source:'@query',mode:'twoWay'}}
  return p
}
