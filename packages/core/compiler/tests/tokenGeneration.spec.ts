import {it,expect} from 'vitest'
import {defineConfig,blankProject,authoringIndex,reviewTokens,openTokenProject,resolveAuthored,
 generationRecords,reviewStoredStep,reviewGeneration,generationStatus,type TokenCommand,type TokenProvider,
 type GenerationRequest,type TokenProject} from '../src'
import {spacingProvider} from '../src/editor/foundationProvider'
import {material} from '../../../../generators/providers/material'

const modules=defineConfig({modules:{tokenProviders:[spacingProvider],colorScaleProviders:[material()]}}).modules
const change=(p:TokenProject,...commands:TokenCommand[])=>reviewTokens(p,commands).next
const layer:TokenCommand={action:'layer',id:'l',label:'Local'}
const base=()=>change(blankProject(),layer)
const color=(id:string,value:unknown):TokenCommand=>({action:'token',path:id,parent:'l',info:{id,semanticType:'color',layer:'primitive'},value})
const rgb=(n:number)=>({colorSpace:'srgb',components:[0,n,0]})
const seed=()=>change(base(),color('seed',rgb(1)),color('alias','{seed}'))
const request:GenerationRequest={id:'r',provider:'color.material',inputs:{seed:'seed'},mode:'light',keep:true,
 parent:'l',prefix:'ink',parameters:{tones:[0,100]}}
const apply=(p:TokenProject,r=request)=>reviewGeneration(p,modules,r).apply(p,modules)
const steps=(p:TokenProject)=>generationRecords(p.authoredTokens)[0]
const read=(p:TokenProject,path:string)=>resolveAuthored(p.authoredTokens).resolved.get(path)!.$value
it('persists one-shot results as editable data and retains managed Foundation identities',()=>{
 const r={...request,provider:'alma.spacing',inputs:{},parameters:{spacingBase:1},prefix:'layout'}
 const q=apply(base(),{...r,keep:false})
 expect(read(q,'layout.spacing.0')).toEqual({value:0,unit:'px'})
 expect(steps(q).keep).toBe(false)
 expect(()=>apply(q,r)).toThrow(/new instance/)
 const p=apply(base(),r)
 const updated=apply(p,{...r,parameters:{spacingBase:2}})
 expect(steps(updated).outputs.map(o=>o.id)).toEqual(steps(p).outputs.map(o=>o.id))
 expect(read(updated,'layout.spacing.5')).toEqual({value:12,unit:'px'})
})
it('reuses material tones, keeps overrides and detaches without breaking alias consumers',()=>{
 const p=apply(seed())
 expect(reviewGeneration(p,modules,request).changed).toBe(false)
 const next={...request,parameters:{tones:[0,40,100]}}
 const q=apply(p,next)
 expect(steps(q).outputs.map(o=>o.id)).toEqual(['r/tone/0','r/tone/40','r/tone/100'])
 expect(read(q,'ink.tone.0')).toMatchObject({components:[0,0,0]})
 const original=authoringIndex(q).tokens.get('r/tone/40')!
 const manual=change(q,color('linked','{ink.tone.40}'),{action:'token',parent:'l',path:original.path,info:original.info,value:rgb(0)},color('seed',rgb(0)))
 const review=reviewGeneration(manual,modules,next)
 expect(review.changes[1]).toMatchObject({status:'Overridden',consumers:['linked']})
 const saved=review.apply(manual,modules)
 expect(read(saved,'linked')).toEqual(rgb(0))
 const reset=reviewGeneration(saved,modules,next,{reset:['tone/40']}).apply(saved,modules)
 expect(read(reset,'linked')).toEqual(steps(saved).outputs[1].base)
 expect(read(reset,'linked')).not.toEqual(read(q,'ink.tone.40'))
 const deletion=reviewGeneration(reset,modules,request)
 expect(deletion.blocked).toBe(true)
 expect(()=>deletion.apply(reset,modules)).toThrow(/conflicts/)
 const retained=reviewGeneration(reset,modules,request,{detach:['tone/40']}).apply(reset,modules)
 const renewed=apply(retained,next)
 expect(steps(renewed).outputs).toHaveLength(2)
 expect(read(renewed,'linked')).toEqual(read(reset,'linked'))
 expect(()=>change(renewed,color('seed','{ink.tone.100}'))).toThrow(/Generation cycle/)
})
it('reopens offline, keeps live aliases and rejects stale snapshots and silent version replacement',()=>{
 const p=apply(seed())
 const plan=reviewGeneration(p,modules,request)
 const offline=openTokenProject(JSON.parse(JSON.stringify(p)))
 expect(generationStatus(offline,steps(offline),{})).toEqual({available:false,stale:false,versionChanged:false})
 const edited=change(offline,color('seed',rgb(0)))
 expect(read(edited,'alias')).toEqual(rgb(0))
 expect(generationStatus(edited,steps(edited),{}).stale).toBe(true)
 expect(()=>reviewGeneration(edited,{},request)).toThrow(/Restore provider/)
 expect(()=>plan.apply(edited,modules)).toThrow(/Stale/)
 const newer={colorScaleProviders:[{...material(),adapterVersion:'2'}]}
 expect(generationStatus(edited,steps(edited),newer).versionChanged).toBe(true)
 expect(()=>reviewGeneration(edited,newer,request)).toThrow(/version change/)
 const preview=reviewGeneration(edited,newer,request,{upgrade:true})
 expect(()=>preview.apply(edited,modules)).toThrow(/Stale/)
 expect(steps(preview.apply(edited,newer)).pin.adapterVersion).toBe('2')
})
it('protects occupied names and validates independent registered implementations',()=>{
 const local:TokenProvider={capability:'tokenProvider',id:'example.my-scale',adapterVersion:'1',parameterVersion:1,
  upstream:'test',modes:['light'],label:'Example',inputs:{},parameters:{n:{type:'number',min:0,max:3}},
  generate:({parameters})=>[{key:'amount',type:'number',value:parameters.n}]}
 const host=defineConfig({modules:{tokenProviders:[local]}}).modules
 const req={...request,provider:local.id,inputs:{},parameters:{n:0}}
 const p=base()
 const preview=reviewGeneration(p,host,req)
 const saved=preview.apply(p,host)
 expect(read(saved,'ink.amount')).toBe(0)
 expect(reviewGeneration(saved,host,{...req,id:'other'}).blocked).toBe(true)
 expect(()=>reviewGeneration(saved,host,{...req,parameters:{n:4}})).toThrow(/within/)
 expect(()=>defineConfig({modules:{tokenProviders:[local,local]}})).toThrow(/duplicate/)
 expect(reviewGeneration(change(seed(),color('ink.tone.0',rgb(0))),modules,request).blocked).toBe(true)
})

it('keeps a zero override through an equal base, resets offline and never reclaims a detached step',()=>{
 const r={...request,provider:'alma.spacing',inputs:{},parameters:{spacingBase:1},prefix:'space'}
 const p=apply(base(),r)
 const step=steps(p).outputs.find(item=>item.key==='spacing/1')!
 const entry=authoringIndex(p).tokens.get(step.id)!
 const edit=change(p,{action:'token',parent:'l',info:entry.info,path:entry.path,value:{unit:'px',value:0}})
 const equal=apply(edit,{...r,parameters:{spacingBase:.01}})
 expect(steps(equal).outputs.find(o=>o.id===step.id)?.base).toMatchObject({value:0})
 const updated=apply(equal,r)
 expect(read(updated,entry.path)).toMatchObject({value:0})
 const restored=reviewStoredStep(updated,'r',step.key,'reset').apply(updated)
 expect(read(restored,entry.path)).toMatchObject({value:1})
 const detached=reviewStoredStep(restored,'r',step.key,'detach').apply(restored)
 expect(read(apply(detached,{...r,parameters:{spacingBase:4}}),entry.path)).toMatchObject({value:1})
})
