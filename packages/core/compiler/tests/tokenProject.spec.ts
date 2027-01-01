import {describe,it,expect} from 'vitest'
import {tokenScope,acceptTokens,authoringIndex,blankProject,exportAuthored,initialize,latestCoreRevision,openTokenProject,resolveAuthored,reviewTokens,type TokenCommand,type TokenProject} from '../src'
const px=(value:number)=>({value,unit:'px'})
const layer=(id:string,label=id):TokenCommand=>({action:'layer',id,label})
const group=(id:string,parent:string,label=id):TokenCommand=>({action:'group',parent,id,label})
const token=(parent:string,id:string,path:string,value:unknown):TokenCommand=>({action:'token',parent,path,value,info:{id,semanticType:'dimension',layer:'primitive'}})
function run(p:TokenProject,...commands:TokenCommand[]){
 return acceptTokens(p,reviewTokens(p,commands))
}
const step=(value:number)=>token('steps','unit.id','raw.unit',px(value))
const setup=()=>run(initialize({starter:'blank'}).config,layer('raw','Сырьё'),group('steps','raw','Размеры'),step(4),
 layer('ui','Интерфейс'),group('panel','ui','Панель'),token('panel','space','ui.inset',{op:'alma.multiply',version:1,args:[{token:'unit.id'},3]}),
 token('panel','alias','ui.pad','{ui.inset}'))
const read=(p:TokenProject,path='ui.pad')=>resolveAuthored(p.authoredTokens).resolved.get(path)?.$value
describe('Blank authoring',()=>{
 it('opens without inventory or implicit preset and preserves the current revision',()=>{
  const result=initialize({starter:'blank'})
  expect(result.presets).toEqual([])
  expect(result.config).toEqual(blankProject())
  expect(result.config.themes).toEqual({revision:{version:latestCoreRevision}})
  expect(authoringIndex(result.config).layers).toEqual([])
  expect(resolveAuthored(result.config.authoredTokens).resolved.size).toBe(0)
  expect(JSON.parse(exportAuthored(result.config.authoredTokens,'strict').text)).toEqual({})
  const draft={version:2 as const,config:result.config}
  expect(initialize({draft})).toEqual(result)
  expect(()=>initialize({draft,starter:'tokens'})).toThrow()
  expect(()=>openTokenProject({...result.config,themes:{revision:{version:1}}})).toThrow(/Unsupported Core/)
 })
 it('preserves both links across transfer and roundtrip, recalculates the consumers and rejects stale plans',()=>{
  const p=setup(),before=JSON.stringify(p)
  const plan=reviewTokens(p,[{action:'move',id:'steps',parent:'ui',before:'panel'},{action:'rename',id:'steps',label:'База'}])
  expect(JSON.stringify(p)).toBe(before)
  const next=openTokenProject(JSON.parse(JSON.stringify(acceptTokens(p,plan))))
  expect(next.authoredTokens).toEqual(p.authoredTokens)
  expect(authoringIndex(next).byId.get('ui')?.tokens).toEqual(['steps','panel'])
  expect(read(next)).toEqual(px(12))
  const changed=run(next,step(6))
  expect(read(changed)).toEqual(px(18))
  expect(exportAuthored(changed.authoredTokens,'css').text).toContain('--ui-inset: 18px')
  expect(JSON.parse(exportAuthored(changed.authoredTokens,'strict').text).ui.pad.$value).toBe('{ui.inset}')
  expect(()=>acceptTokens(changed,plan)).toThrow(/Stale/)
  expect(()=>run(changed,{action:'remove',id:'steps'})).toThrow(/used by/)
 })
 it('rejects cycles, multiple parents, orphans, duplicate IDs, excessive nesting and unsafe keys',()=>{
  const p=setup()
  for(const item of ['steps','unit.id','absent','raw']){
   const invalid=structuredClone(p)
   invalid.organization.groups[1].tokens.push(item)
   expect(()=>openTokenProject(invalid)).toThrow()
  }
  expect(()=>run(p,layer('panel'))).toThrow()
  expect(()=>run(p,token('ui','bad','__proto__.x',px(4)))).toThrow()
  expect(()=>run(p,{action:'move',id:'steps',parent:'steps'})).toThrow()
  expect(()=>run(p,...Array.from({length:65},(_,i)=>group('g'+i,i?'g'+(i-1):'steps')))).toThrow(/depth/)
  const invalid=structuredClone(p)
  invalid.organization.groups[1].tokens=[]
  expect(()=>openTokenProject(invalid)).toThrow(/Orphan/)
 })
 it('distinguishes groups by identity, keeps mixed children and returns to zero after ungroup',()=>{
  const p=run(setup(),group('a','ui','Размеры'),group('b','a'),group('c','b'),group('d','c'),group('e','d'),
   {action:'token',parent:'raw',path:'motion.short',info:{id:'short',semanticType:'duration',layer:'primitive'},value:{value:120,unit:'ms'}})
  expect(authoringIndex(openTokenProject(p)).ancestors('e')).toHaveLength(5)
  const flat=run(p,{action:'ungroup',id:'steps'})
  expect(authoringIndex(flat).parents.get('unit.id')).toBe('raw')
  expect(run(flat,{action:'remove',id:'ui'},{action:'remove',id:'raw'})).toEqual(blankProject())
 })
 it('enforces author rules in base and dormant values without rounding',()=>{
  const p=run(setup(),group('even','ui'),{action:'rule',id:'even',rule:{types:['dimension'],minimum:0,step:2,units:['px']}})
  const odd=run(p,step(3))
  const move:TokenCommand={action:'move',id:'steps',parent:'even'}
  expect(()=>run(odd,move)).toThrow(/even/)
  const moved=run(odd,step(0),move)
  expect(()=>run(moved,step(3))).toThrow(/even/)
  expect(()=>run(moved,{action:'rule',id:'steps',rule:{maximum:-1}})).toThrow(/even.*steps/)
  expect(read(run(moved,{action:'rule',id:'even'},step(3)))).toEqual(px(9))
 })
 it('remaps internal aliases and repeated operands while retaining external sources',()=>{
  const p=run(setup(),token('panel','double','ui.double',{op:'alma.add',version:1,args:[{token:'space'},{token:'space'}]}))
  const copy=run(p,{action:'duplicate',id:'panel',label:'Copy',ids:{panel:'copy',space:'s2',alias:'a2',double:'d2'},paths:{space:'other.space',alias:'other.alias',double:'other.double'}})
  const changed=run(copy,token('panel','space','ui.inset',px(1)))
  expect(read(changed,'other.double')).toEqual(px(24))
  expect(read(changed,'other.alias')).toEqual(px(12))
  expect(read(changed,'ui.double')).toEqual(px(2))
  expect(read(run(changed,step(6)),'other.alias')).toEqual(px(18))
 })
 it('only renames public paths explicitly and blocks normalized collisions',()=>{
  const p=setup()
  expect(()=>run(p,{action:'path',id:'space',path:'UI-pad'})).toThrow(/collision/)
  const changed=run(p,{action:'path',id:'space',path:'panel.delta'})
  expect(authoringIndex(changed).tokens.get('alias')?.row.$value).toBe('{panel.delta}')
  expect(read(changed)).toEqual(px(12))
 })
})

it('uses one isolated candidate for scale insertion, edits, collisions and aliases',()=>{
 const source=run(blankProject(),layer('scale'))
 const steps=Array.from({length:500},(_,i)=>token('scale','s'+i,'length.t'+i,px(i)))
 const final=token('scale','s0','length.t0','{length.t499}')
 const next=run(source,...steps,final)
 expect(read(next,'length.t0')).toEqual(px(499))
 expect(authoringIndex(next).tokens.size).toBe(500)
 expect(()=>reviewTokens(source,[...steps,token('scale','bad','length.t1',px(0))])).toThrow(/Duplicate/)
 expect(()=>reviewTokens(source,[...steps,token('scale','scale','extra',px(1))])).toThrow(/Duplicate/)
 expect(source.authoredTokens).toEqual({})
})

it('uses stable consumer IDs for a read-only scoped build with direct reasons',()=>{
 const project=run(setup(),token('steps','extra','raw.other',px(99)))
 const saved=JSON.stringify(project)
 const output=tokenScope(project,['alias'])
 expect(output.rows.map(row=>[row.path,row.sources])).toEqual([
  ['ui.pad',['ui.inset']],['ui.inset',['raw.unit']],['raw.unit',[]]
 ])
 expect(output.css().text).toContain('--ui-pad:')
 expect(output.css().text).not.toContain('raw-other')
 expect(JSON.stringify(project)).toBe(saved)
 expect(()=>tokenScope(project,['ui.pad'])).toThrow(/Missing pinned token/)
 expect(()=>tokenScope(project,['alias','alias'])).toThrow(/distinct/)
 const moved=run(project,{action:'path',id:'alias',path:'card.pad'})
 expect(tokenScope(moved,['alias']).rows[0]).toMatchObject({path:'card.pad',value:px(12)})
 expect(tokenScope(project,['alias']).rows[0].path).toBe('ui.pad')
})

it('does not repeatedly enumerate a wide parent during public path cleanup',()=>{
 function measure(width:number){
  const commands=[layer('raw'),token('raw','unit','wide.unit',px(4))]
  for(let i=0;i<width;i++)commands.push(token('raw','t'+i,'wide.t'+i,'{wide.unit}'))
  const source=run(blankProject(),...commands)
  let count=0
  const keys=Object.keys
  // Count full scans of the common parent, including unrelated validation.
  Object.keys=((o:object)=>{
   if(Object.hasOwn(o,'t0')||Object.hasOwn(o,'t1'))count++
   return keys(o)
  }) as typeof Object.keys
  try{
   const plan=reviewTokens(source,[{action:'path',id:'unit',path:'wide.deep'}])
   expect(plan.affected).toHaveLength(width+1)
   return count
  }finally{Object.keys=keys}
 }
 const small=measure(4)
 expect(small).toBeGreaterThan(0)
 expect(measure(128)).toBe(small)
})
it('moves only the source and direct path references and rejects changed plans',()=>{
 const p=setup()
 const preview=reviewTokens(p,[{action:'path',id:'unit.id',path:'other.source'}])
 expect(new Set(preview.affected)).toEqual(new Set(['unit.id','space','alias']))
 const moved=acceptTokens(p,preview)
 expect(read(moved,'ui.inset')).toEqual(px(12))
 expect(authoringIndex(moved).tokens.get('space')?.row.$value).toEqual(authoringIndex(p).tokens.get('space')?.row.$value)
 expect(()=>acceptTokens(moved,preview)).toThrow(/Stale/)
 expect(()=>acceptTokens(p,{...preview,commands:[{action:'path',id:'unit.id',path:'another'}]})).toThrow(/Changed/)
 expect(()=>acceptTokens(p,{...preview,next:blankProject()})).toThrow(/Changed/)
 for(const path of ['ui','ui.pad','ui.pad.nested'])expect(()=>reviewTokens(p,[{action:'path',id:'unit.id',path}])).toThrow()
 expect(openTokenProject(moved)).toEqual(moved)
})
