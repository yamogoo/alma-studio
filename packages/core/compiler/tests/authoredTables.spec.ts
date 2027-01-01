import {it,expect} from 'vitest'
import {emptyTokenArchetype,addTokenVariant,tokenArchetypes,acceptTokens,reviewTokens,blankProject,axisKey,resolveAuthored,
 authoringIndex,openTokenProject,type TokenProject,type TokenCommand} from '../src'
const run=(p:TokenProject,...commands:TokenCommand[])=>acceptTokens(p,reviewTokens(p,commands))
const layer:TokenCommand={action:'layer',label:'Essentials',id:'essentials'}
const token=(id:string,kind:'dimension'|'color',value:unknown):TokenCommand=>({action:'token',parent:'essentials',path:'custom.'+id,info:{id,semanticType:kind,layer:'primitive'},value})
const px=(value:number)=>({value,unit:'px'})
const read=(p:TokenProject,id:string,...selection:string[])=>resolveAuthored(p.authoredTokens,{mode:axisKey(selection)}).resolved.get('custom.'+id)!.$value
it('shares a Geometry matrix across elements and retains density exceptions on their source',()=>{
 const box=emptyTokenArchetype('tile','geometry','Tile')
 box.elements.frame={label:'Frame',channels:{width:'width'}}
 box.elements.glyph={label:'Mark',channels:{width:'icon'}}
 const large=addTokenVariant(box,'variant-size','large','Large','lg')
 const paired=addTokenVariant(large,'variant-intent','primary','Primary','lgPrimary','variant-size/large')
 const p=run(blankProject(),layer,token('step','dimension',px(4)),
  token('width','dimension',{op:'alma.multiply',version:1,args:[{token:'step'},8]}),token('icon','dimension',px(16)),
  {action:'axis',axis:{kind:'density',id:'scale',label:'Scale',options:[{id:'tight',label:'Tight'}]}},
  {action:'archetype',definition:paired},
  {action:'override',id:'width',mode:'lg',value:px(44)},
  {action:'override',id:'width',mode:axisKey(['lgPrimary','tight']),value:px(38)})
 expect(read(p,'width')).toEqual(px(32))
 expect(read(p,'width','lgPrimary')).toEqual(px(44))
 expect(read(p,'width','lgPrimary','tight')).toEqual(px(38))
 expect(read(p,'icon','lgPrimary','tight')).toEqual(px(16))
 const changed=run(p,{action:'override',id:'width',mode:'lg',value:px(46)},
  {action:'reset',id:'width',mode:axisKey(['lgPrimary','tight'])})
 expect(read(changed,'width','lgPrimary','tight')).toEqual(px(46))
 expect(authoringIndex(changed).tokens.size).toBe(3)
 expect(()=>run(p,{action:'remove',id:'icon'})).toThrow(/Tile.*Mark.*width.*icon/)
 const loop=structuredClone(paired)
 loop.matrix.pairs['variant-size/large'].parent='variant-intent/primary/variant-size/large'
 expect(()=>run(p,{action:'archetype',definition:loop})).toThrow(/Cyclic/)
})
it('retains two elements, repeated surface channels and isolated states with one sparse change',()=>{
 const rgb=(c:number)=>({colorSpace:'srgb',components:[c,c,c]})
 const face=emptyTokenArchetype('rail','surface','Rail')
 face.elements.line={label:'Line',channels:{background:'tone','background-edge':'edge'}}
 face.elements.mark={label:'Mark',channels:{foreground:'ink'}}
 face.states={enabled:true,active:['hover','focused']}
 const p=run(blankProject(),layer,token('tone','color',rgb(1)),token('edge','color',rgb(.9)),token('ink','color',rgb(0)),
  {action:'archetype',definition:face},{action:'override',id:'tone',mode:'rail/state/hover',value:rgb(.8)})
 const saved=openTokenProject(JSON.parse(JSON.stringify(p)))
 expect(read(saved,'tone','rail/state/hover')).toEqual(rgb(.8))
 expect(read(saved,'tone','rail/state/focused')).toEqual(rgb(1))
 expect(read(saved,'edge','rail/state/hover')).toEqual(rgb(.9))
 expect([...authoringIndex(saved).tokens.values()].filter(row=>row.info.modes)).toHaveLength(1)
 expect(tokenArchetypes(saved.authoredTokens)).toEqual([face])
 expect(()=>run(p,token('tone','dimension',px(9)))).toThrow(/surface binding/)
})
