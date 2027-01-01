import {it,expect} from 'vitest'
import {foundationCommands,authoringTarget,acceptTokens,reviewTokens,initialize,resolveAuthored,exportAuthored,reviewContexts,axisKey,tokenAxes,authoringIndex,
 type AuthoringAxis,type TokenProject,type TokenCommand} from '../src'
const run=(p:TokenProject,...actions:TokenCommand[])=>acceptTokens(p,reviewTokens(p,actions))
const base=()=>initialize({starter:'blank'}).config
const layer:TokenCommand={action:'layer',label:'Custom',id:'mixed'}
const number=(id:string,value:unknown):TokenCommand=>({action:'token',parent:'mixed',path:id,info:{id,layer:'primitive',semanticType:'number'},value})
const a:AuthoringAxis={kind:'appearance',id:'appearance',label:'Sky',options:['dawn','dusk'].map(id=>({
 id,label:id,owner:{id:'sky',label:'Sky'},sections:[]
}))}
const d:AuthoringAxis={kind:'density',id:'density',label:'Zoom',options:['wide','narrow'].map(id=>({id,label:id}))}
const setup=()=>run(base(),layer,number('unit',4),number('pad',{op:'alma.multiply',version:1,args:[{token:'unit'},3]}),
 {action:'axis',axis:a},{action:'axis',axis:d})
const override=(id:string,mode:string,value:unknown):TokenCommand=>({action:'override',id,mode,value})
function read(p:TokenProject,id:string,...choices:string[]){
 return resolveAuthored(p.authoredTokens,{mode:axisKey(choices)}).resolved.get(id)!.$value
}
it('builds sparse snapshots and keeps base values, contexts and public paths independent of navigation',()=>{
 const mode=axisKey(['dawn','wide'])
 const p=run(setup(),override('unit','dawn',2),override('unit','wide',0),override('unit',mode,6))
 expect(read(p,'pad')).toBe(12)
 expect(reviewContexts(p.authoredTokens).modes).toHaveLength(4)
 const moved=run(p,{action:'layer',id:'another',label:'Another'},{action:'move',id:'unit',parent:'another'})
 for(const [first,second,n] of [['dawn','wide',18],['dawn','narrow',6],['dusk','wide',0],['dusk','narrow',12]] as const){
  const mode=axisKey([second,first])
  expect(read(moved,'pad',first,second)).toBe(n)
  const snapshot=exportAuthored(moved.authoredTokens,'strict',{mode})
  expect(JSON.parse(snapshot.text).pad.$value).toBe(n)
 }
 const reset=run(p,{action:'reset',id:'unit',mode})
 expect(read(reset,'pad','wide','dawn')).toBe(0)
 expect(read(reset,'pad','dawn')).toBe(6)
 expect(()=>run(p,{action:'removeAxis',id:'density'})).toThrow(/unit.*wide/)
 const removed=run(p,{action:'removeAxis',id:'density',discard:true})
 expect(read(removed,'pad','dawn')).toBe(6)
 expect(authoringIndex(removed).tokens.size).toBe(2)
 expect(()=>read(removed,'pad','wide')).toThrow(/Unknown/)
})
it('keeps incompatible appearances separate but catches a cycle in a single combined context',()=>{
 const p=run(setup(),number('other',8),override('unit','dawn','{other}'),override('other','dusk','{unit}'))
 expect(read(p,'unit','dawn')).toBe(8)
 expect(read(p,'other','dusk')).toBe(4)
 expect(()=>read(p,'unit','dawn','dusk')).toThrow(/Conflicting/)
 expect(()=>run(p,override('other','wide','{unit}'))).toThrow(/cycle|ircular/i)
 expect(()=>run(p,override('other','unknown',3))).toThrow(/Unknown/)
})
it('preserves all eight section sets without forcing Default or projecting a second appearance',()=>{
 const sections=['appearance','modules','extensions'] as const
 for(let mask=0;mask<8;mask++){
  const selected=sections.filter((_,i)=>mask&(1<<i))
  const options=[0,1,2,3].map(i=>({id:'opt'+i,label:'Option '+i,owner:i?{id:'main',label:'Main'}:{id:'solo',label:'Solo'},sections:i?selected:[]}))
  const p=run(base(),{action:'axis',axis:{kind:'appearance',id:'sky',label:'Sky',options}})
  const saved=initialize({draft:{version:2,config:JSON.parse(JSON.stringify(p)) as TokenProject}})
  expect(tokenAxes(saved.config.authoredTokens)[0].options).toEqual(options)
  expect(authoringIndex(saved.config).tokens.size).toBe(0)
 }
})
it('resolves each platform separately and retains dormant overrides without changing the visual height',()=>{
 const platform:AuthoringAxis={kind:'platform',label:'Device',id:'device',options:[
  {id:'desk',label:'Workstation',units:['px'],settings:{name:'desktop',interaction:{minTargetSize:32}}},
  {id:'touch',label:'Touch',units:['px'],settings:{name:'mobile',interaction:{minTargetSize:48}}},
 ]}
 const project=run(setup(),{action:'axis',axis:platform},override('unit','touch',5),
  {action:'token',parent:'mixed',path:'visual',info:{id:'visual',semanticType:'sizing',layer:'primitive'},value:{value:24,unit:'px'}})
 for(const enabled of [false,true,false,true]){
  const saved=initialize({draft:{version:2,config:{...project,platform:{enabled}}}}).config
  expect(saved.platform.enabled).toBe(enabled)
  expect(saved.authoredTokens).toEqual(project.authoredTokens)
  if(!enabled)continue
  const doc=saved.authoredTokens
  expect(authoringTarget(doc)).toBeUndefined()
  expect(authoringTarget(doc,'desk')?.interaction.minTargetSize).toBe(32)
  expect(authoringTarget(doc,'touch')?.interaction.minTargetSize).toBe(48)
  expect(read(saved,'visual','touch')).toEqual({value:24,unit:'px'})
  expect(read(saved,'pad','touch')).toBe(15)
  expect(read(saved,'pad','desk')).toBe(12)
  expect(()=>read(saved,'visual','desk','touch')).toThrow(/Conflicting/)
 }
 expect(()=>run(project,override('visual','touch',{value:2,unit:'rem'}))).toThrow(/visual/)
})

it('requires explicit Foundation role bindings across ambiguous primitive vocabularies',()=>{
 const p=run(setup(),number('none',0),{action:'token',path:'semantic.radius',parent:'mixed',
  info:{id:'radius',semanticType:'number',layer:'semantic'},value:'{unit}'})
 const axis={kind:'foundation' as const,id:'scale',label:'Scale',roles:['radius'],
  options:[{id:'flat',label:'Flat'},{id:'round',label:'Round'}]}
 const bindings=new Map([['flat',new Map([['radius','none']])]])
 expect(()=>foundationCommands(p,axis,bindings)).toThrow(/Round.*Ambiguous.*unit.*none/)
 expect(()=>run(p,{action:'axis',axis})).toThrow(/semantic.radius.*Flat/)
 bindings.set('round',new Map([['radius','unit']]))
 const next=run(p,...foundationCommands(p,axis,bindings))
 expect(read(next,'semantic.radius','flat')).toBe(0)
 expect(read(next,'semantic.radius','round')).toBe(4)
 const moved=run(next,{action:'path',id:'none',path:'shape.square'})
 expect(read(moved,'semantic.radius','flat')).toBe(0)
 expect(()=>run(next,{action:'reset',mode:'flat',id:'radius'})).toThrow(/Flat/)
 expect(reviewTokens(moved,[{action:'removeAxis',id:'scale',discard:true}]).discarded).toEqual([
  {path:'semantic.radius',mode:'flat',value:'{shape.square}'},
  {path:'semantic.radius',mode:'round',value:'{unit}'},
 ])
})
it('lists the exact dormant and combined values before discarding optional platform settings',()=>{
 const platform:AuthoringAxis={kind:'platform',label:'Device',id:'device',options:[
  {id:'touch',label:'Touch',units:['px'],settings:{name:'mobile',interaction:{minTargetSize:48}}}]}
 const both=axisKey(['touch','dawn'])
 const p=run(setup(),{action:'axis',axis:platform},override('unit','touch',0),override('unit',both,3))
 expect(p.platform.enabled).toBe(false)
 const plan=reviewTokens(p,[{action:'removeAxis',id:'device',discard:true}])
 expect(plan.discarded).toEqual([{path:'unit',mode:'touch',value:0},{path:'unit',mode:both,value:3}])
 expect(read(p,'unit','touch','dawn')).toBe(3)
 expect(read(acceptTokens(p,plan),'unit','dawn')).toBe(4)
})
