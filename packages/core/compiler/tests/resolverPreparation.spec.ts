import {expect,it} from 'vitest'
import {collection,context,controlled} from './repeatedRows'
import {componentSession,resolve,resolvePublic} from '../src/editor/workbench/product/contracts/resolve'
import {definition,type Call} from '../src/editor/workbench/product/contracts/model'
import {emptyScopes,themeRegistry} from '../src/editor/themeScopes'

it.each([33,256])('keeps row state local across four finite levels with %i instances',count=>{
  const {p,call}=collection(count)
  const before=structuredClone(p)
  const registry=themeRegistry([
    {domain:'ui',name:'Light',id:'light',values:{}},{domain:'ui',name:'Dark',id:'dark',values:{}},
    {domain:'syntax',name:'Day',id:'day',values:{}},
  ],emptyScopes(),new Set())
  const styles={dark:{'--local':'1'}}
  const tree=resolve(p,context,'group0',call,{registry,styles,assignments:{
    'group0/row0/host':{ui:{mode:'local',themeId:'dark'}},
  }})
  expect(tree.issues).toEqual([])
  expect(tree.scopeStyles).toEqual(styles)
  let group=tree,seen=0
  for(let depth=0;depth<4;depth++){
    for(let i=depth;i<count;i+=4){
      const child=group.children['row'+i]
      const action=child.roots[0].slots.default[0]
      expect(action.path).toBe(child.path+'/action')
      expect(action.identity).toEqual({id:'select'})
      expect(action.envVars?.themes.ui.id).toBe(i===0?'dark':'light')
      expect(action.props).toMatchObject({selected:i===0,focused:i===1,expanded:i===2,
        intent:i===0?'accent':'neutral',size:'sm',state:i===0?'selected':'default'})
      expect(child.active.action).toBe(true)
      expect(child.traces.active.branch).toBe(i===0?'choose':'else')
      expect(child.traces['action.size'].source).toBe('Local')
      if(i===1)expect(child.traces['action.focused'].source).toBe('Projected')
      seen++
    }
    group=group.children.nested
  }
  expect(seen).toBe(count)
  expect(p).toEqual(before)
})

it('preserves public names, fallback, explicit empty content and typed replacement',()=>{
  const {p}=collection(2)
  const missing=resolve(p,context,'row')
  expect(missing.roots[0].slots.default.map(n=>n.id)).toEqual(['action'])
  expect(missing.traces.tone.source).toBe('Inherited')
  const supplied=[{id:'replacement',component:'button',label:'Next'}]
  for(const body of [[],supplied]){
    const internal=resolve(p,context,'row',{props:{tone:'accent'},slots:{body},state:{chosen:true}})
    const named=resolvePublic(p,context,'row',{props:{color:'accent'},slots:{content:body},state:{selected:true}})
    expect(named).toEqual(internal)
    expect(named.issues).toEqual([])
    expect(named.active.action).toBe(false)
    expect(named.roots[0].slots.default.map(n=>n.id)).toEqual(body.map(n=>n.id))
  }
})

it('replays ordered diagnostics at each occurrence including an inactive malformed branch',()=>{
  const {p,call}=collection(5)
  const row=p.definitions.row
  row.parts[1].when={equals:['absent',true]}
  row.slots.push({...row.slots[0]})
  const tree=resolve(p,context,'group0',call)
  const first=tree.issues.filter(i=>i.address.startsWith('group0/row0/'))
  expect(first.map(i=>i.code)).toMatchInlineSnapshot(`
    [
      "reference",
      "operand",
      "outlet",
      "name",
      "outlet",
      "tree",
    ]
  `)
  expect(tree.issues.filter(i=>i.address.startsWith('group0/row4/'))).toEqual(
    first.map(issue=>({...issue,address:issue.address.replace('/row0/','/row4/')})))
  expect(tree.children.row4.roots).toEqual([])
  expect(tree.issues.map(i=>[i.address,i.reason,i.chain,i.warning])).toHaveLength(5*first.length)
})

it('keeps definition, accepted-type, ownership and computed cycles invalid',()=>{
  for(const indirect of [false,true]){
    const {p}=collection(2)
    const row=p.definitions.row
    const component=indirect?'other':'row'
    p.definitions.other=definition('other','Other',[{id:'nested',name:'Nested',component:'row'}])
    row.parts.push({id:'loop',name:'Loop',component})
    expect(resolve(p,context,'row').issues.some(i=>i.code==='recursive')).toBe(true)
    row.parts.pop()
    row.slots[0].accept.push({component,variants:'all'})
    expect(resolve(p,context,'row').issues.some(i=>i.code==='recursive')).toBe(true)
    row.slots[0].accept.pop()
    const computed=(name:string,ref:string)=>({name,choices:[true,false],compute:{branches:[],else:{ref}}})
    row.facets.active=computed('active',indirect?'second':'active')
    if(indirect)row.facets.second=computed('second','active')
    expect(resolve(p,context,'row').issues.some(i=>i.code==='cycle')).toBe(true)
    row.facets={}
    row.slots[0].fallback=['host']
    expect(resolve(p,context,'row').issues.some(i=>i.code==='cycle')).toBe(true)
  }
})
it('edits controlled text and reevaluates nested calls like a fresh resolution',()=>{
  const p=controlled(),edit=componentSession(p,context,'search')
  for(const query of ['start','next','']){
    const call={shared:{query}}
    expect(edit(call)).toEqual(resolve(p,context,'search',call))
    expect(edit(call).roots[0].props.modelValue).toBe(query)
  }
  const {p:rows,call}=collection(5)
  const session=componentSession(rows,context,'group0')
  for(const input of [call,{},call] as Call[]){
    expect(session(input)).toEqual(resolve(rows,context,'group0',input))
  }
  rows.overrides.row['action.size']='md'
  expect(session(call).children.row0.values['action.size']).toBe('md')
})

it('accepts shared dependencies but rejects indirect slot ownership cycles',()=>{
  const {p}=collection(2)
  const row=p.definitions.row
  row.facets.mirror={name:'mirror',choices:[true,false],compute:{branches:[],else:{ref:'chosen'}}}
  row.facets.both={name:'both',choices:[true,false],compute:{
    branches:[{id:'match',if:{all:[{equals:['active',true]},{equals:['mirror',true]}]},then:true}],else:false}}
  const shared=resolve(p,context,'row',{state:{chosen:true}})
  expect(shared.issues).toEqual([])
  expect(shared.values.both).toBe(true)
  row.parts.push({id:'inner',name:'Inner',component:'container'})
  row.slots[0].fallback=['inner']
  row.slots.push({...row.slots[0],id:'returnSlot',name:'returnSlot',owner:'inner',fallback:['host']})
  expect(resolve(p,context,'row').issues.some(i=>i.code==='cycle'&&
    i.chain.includes('?host')&&i.chain.includes('?inner'))).toBe(true)
})
