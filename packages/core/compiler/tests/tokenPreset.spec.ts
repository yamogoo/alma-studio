import {it,expect} from 'vitest'
import {blankProject,reviewTokens,createTokenPreset,reviewTokenPreset,resolveAuthored,authoringIndex,reviewGeneration,generationRecords} from '../src'
import {spacingProvider} from '../src/editor/foundationProvider'
const origin=reviewTokens(blankProject(),[
 {action:'layer',id:'layer',label:'Main'},
 {action:'group',id:'branch',parent:'layer',label:'Branch'},
 {action:'token',parent:'layer',path:'raw.unit',info:{id:'raw',semanticType:'number',layer:'primitive'},value:3},
 {action:'token',parent:'branch',path:'ui.double',info:{id:'calc',semanticType:'number',layer:'primitive'},
  value:{op:'alma.add',version:1,args:[{token:'raw'},{token:'raw'}]}},
 {action:'token',parent:'branch',path:'ui.alias',info:{id:'link',semanticType:'number',layer:'primitive'},value:'{ui.double}'},
]).next
it('stages an isolated subtree with external imports or explicitly rebound operands and fresh IDs on every use',()=>{
 const preset=createTokenPreset(origin,'Pad','branch')
 const snapshot=JSON.stringify(preset)
 expect(preset.external).toEqual(['raw'])
 const p=blankProject()
 const plan=reviewTokenPreset(p,preset,{prefix:'first'})
 const one=plan.apply(p)
 expect(()=>reviewTokenPreset(one,preset,{prefix:'first'})).toThrow(/Occupied/)
 const local=reviewTokens(one,[{action:'layer',id:'mine',label:'Mine'},
  {action:'token',parent:'mine',path:'local.step',info:{id:'step',semanticType:'number',layer:'primitive'},value:5}]).next
 const second=reviewTokenPreset(local,preset,{prefix:'second',parent:'mine',use:new Map([['raw','step']])})
 expect(second.ids.get('calc')).not.toBe(plan.ids.get('calc'))
 expect(()=>second.apply(one)).toThrow(/Stale/)
 const two=second.apply(local)
 const result=resolveAuthored(two.authoredTokens)
 expect(result.resolved.get('second.ui.alias')!.$value).toBe(10)
 expect(result.resolved.get('first.ui.alias')!.$value).toBe(6)
 expect(result.dependencies.get('second.ui.double')).toEqual(new Set(['local.step']))
 expect(authoringIndex(two).tokens.size).toBe(6)
 expect(JSON.stringify(preset)).toBe(snapshot)
})
it('keeps a copied generator independently editable after removing the preset',()=>{
 const host={tokenProviders:[spacingProvider]}
 const source=reviewGeneration(origin,host,{id:'s',provider:'alma.spacing',parent:'layer',prefix:'shape',mode:'light',
  inputs:{},parameters:{spacingBase:1},keep:true}).apply(origin,host)
 const next=reviewTokenPreset(blankProject(),createTokenPreset(source,'Whole')).apply(blankProject())
 const [recipe]=generationRecords(next.authoredTokens)
 const changed=reviewGeneration(next,host,{...recipe,parameters:{spacingBase:2}}).apply(next,host)
 expect(resolveAuthored(changed.authoredTokens).resolved.get('shape.spacing.5')?.$value).toMatchObject({value:12})
 expect(resolveAuthored(source.authoredTokens).resolved.get('shape.spacing.5')?.$value).toMatchObject({value:6})
})
