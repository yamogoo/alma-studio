import {it,expect} from 'vitest'
import {blankProject,tokenScope,authoringIndex,stageTokenImport,previewTokenImport,reviewTokens,exportAuthored,resolveAuthored} from '../src'
const px=(value:number)=>({value,unit:'px'})
const audit={'org.example.audit':{sequence:[3,1,2]}}
const fixture={unit:{$type:'dimension',$root:{$value:px(4)},large:{$value:px(12)},$extensions:audit},
 panel:{inset:{$type:'dimension',$value:'{unit.$root}'}}}
const target={layer:'Длины'}
const start=blankProject()
it('preserves root aliases and unknown group extensions through movement, repathing and reimport',()=>{
 const plan=stageTokenImport(start,JSON.stringify(fixture),target)
 expect(plan.count).toBe(3)
 expect(start.authoredTokens).toEqual({})
 const next=plan.apply(start)
 const changed=reviewTokens(next,[{action:'layer',id:'other',label:'Other'},
  {action:'move',id:plan.ids.get('unit')!,parent:'other'}]).next
 expect(resolveAuthored(changed.authoredTokens).resolved.get('panel.inset')?.$value).toEqual(px(4))
 const root=plan.ids.get('unit.$root')!
 const path=reviewTokens(changed,[{action:'path',id:root,path:'base.size'}]).next
 const raw=exportAuthored(path.authoredTokens,'strict').text
 expect(plan.warnings[0]).toContain('JSON Pointer')
 expect(decodeURIComponent(JSON.parse(raw).panel.inset.$value.$ref)).toBe('#/base/size/$value')
 expect(resolveAuthored(path.authoredTokens).resolved.get('panel.inset')?.$value).toEqual(px(4))
 const again=stageTokenImport(start,raw,target).apply(start)
 expect(JSON.parse(exportAuthored(again.authoredTokens,'strict').text).unit.$extensions).toEqual(audit)
 expect(()=>plan.apply(next)).toThrow(/Stale/)
 expect(()=>stageTokenImport(next,raw,target)).toThrow(/occupied/)
})
it('stages nested extends and escaped pointers without interpreting opaque metadata',()=>{
 const raw=JSON.stringify({a:{$type:'dimension','s/~':{$value:px(3),$deprecated:true,$description:'Native'}},
  b:{$extends:'{a}'},c:{nested:{$extends:'{b}'}},linked:{$type:'dimension',$value:{$ref:'#/c/nested/s~1~0/$value'}}})
 const plan=stageTokenImport(start,raw,target)
 expect(plan.warnings.length).toBe(1)
 const p=plan.apply(start)
 expect(authoringIndex(p).tokens.size).toBe(4)
 expect(resolveAuthored(p.authoredTokens).resolved.get('linked')?.$value).toEqual(px(3))
 expect(JSON.parse(exportAuthored(p.authoredTokens,'strict').text).a['s/~'].$deprecated).toBe(true)
})
it('refuses unsafe keys, unsupported projects, untrusted IDs, group references, cycles and missing values',()=>{
 for(const raw of ['{"__proto__":{}}','{"starter":"blank"}',...[
  {x:{$type:'number',$value:0,$extensions:{'org.alma':{id:'hijack'}}}},
  {x:{$type:'number',$value:'{x}'}},{x:{$type:'number',$value:'{absent}'}},
  {unit:fixture.unit,bad:{$type:'dimension',$value:'{unit}'}},{'x.y':{$type:'number',$value:2}},
  {z:{$type:'number',$value:{$ref:'https://example.test/token'}}}
 ].map(v=>JSON.stringify(v))])expect(()=>stageTokenImport(start,raw,target)).toThrow()
 expect(start).toEqual(blankProject())
})

import {exportCoreTokens,stageCoreTokens} from '../src/tokens'
import {addTokenVariant,emptyTokenArchetype,tokenAxes,tokenArchetypes,axisKey} from '../src'
it('takes only token definitions across projects, remapping stable formula, variant and platform operands together',()=>{
 const table=emptyTokenArchetype('tile','geometry','Tile')
 table.elements.part={label:'Part',channels:{width:'out'}}
 const p=reviewTokens(start,[
  {action:'layer',id:'original',label:'Button'},
  {action:'token',parent:'original',path:'Button.width',info:{id:'basis',semanticType:'dimension',layer:'primitive'},value:px(6)},
  {action:'token',parent:'original',path:'Button.height',info:{id:'out',semanticType:'dimension',layer:'primitive'},
   value:{op:'alma.add',version:1,args:[{token:'basis'},{token:'basis'}]}},
  {action:'axis',axis:{id:'device',kind:'platform',label:'Device',options:[
   {id:'pad',label:'Pad',units:['px'],settings:{name:'mobile',interaction:{minTargetSize:44}}}]}},
  {action:'archetype',definition:addTokenVariant(table,'variant-size','large','Large','lg')},
  {action:'override',id:'basis',mode:axisKey(['pad','lg']),value:px(0)}
 ]).next
 const before=JSON.stringify(p)
 const raw=exportCoreTokens(p)
 expect(raw).not.toMatch(/consumerScope|uiKit|projectId|recipeOverrides|\$extensions/)
 for(const platformEnabled of [true,false]){
  const {config,count}=stageCoreTokens(raw,{platformEnabled})
  if(!('starter' in config))throw Error('Unexpected preset')
  expect(count).toBe(2)
  expect(config.platform.enabled).toBe(platformEnabled)
  const ids=authoringIndex(config)
  expect(ids.layers).not.toContain('original')
  const table=tokenArchetypes(config.authoredTokens)[0]
  expect(ids.tokens.get(Object.values(table.elements)[0].channels.width)?.path).toBe('Button.height')
  const choices=tokenAxes(config.authoredTokens).map(axis=>axis.options[0].id)
  expect(choices).not.toContain('lg')
  expect(choices).not.toContain('pad')
  for(const mode of ['',axisKey(choices)])
   expect(resolveAuthored(config.authoredTokens,{mode}).resolved.get('Button.height')?.$value).toEqual(px(mode?0:12))
 }
 const forged=JSON.parse(raw)
 forged.tokens[0].info.uiKitBindings={}
 expect(()=>stageCoreTokens(JSON.stringify(forged),{platformEnabled:true})).toThrow(/transfer field/)
 expect(JSON.stringify(p)).toBe(before)
 expect(()=>exportCoreTokens(stageTokenImport(start,JSON.stringify(fixture),target).apply(start))).toThrow(/org.example.audit/)
})

it('round trips explicit empty groups without exporting reserved identities',()=>{
 const pending={$description:'Reserved',$deprecated:false,$extensions:audit}
 const input={pending,unit:{$type:'number',$root:{$value:2},nested:{empty:{},pending},'s/~':{$value:3}},
  linked:{$type:'number',$value:{$ref:'#/unit/s~1~0/$value'}}}
 const p=stageTokenImport(start,JSON.stringify(input),target).apply(start)
 const original=structuredClone(p)
 const text=exportAuthored(p.authoredTokens,'strict').text
 expect(JSON.parse(text)).toMatchObject(input)
 expect(text).not.toContain('org.alma')
 expect(p).toEqual(original)
 const restored=stageTokenImport(start,text,target).apply(start)
 expect(resolveAuthored(restored.authoredTokens).resolved.get('linked')?.$value).toBe(3)
 expect(exportAuthored(restored.authoredTokens,'strict').text).toBe(text)
})
it('refuses every lossy v1 metadata path before producing a transfer',()=>{
 const input={$description:'root',group:{$description:'group',x:{$type:'number',$description:'keep',$deprecated:false,$value:1}}}
 const p=stageTokenImport(start,JSON.stringify(input),target).apply(start)
 for(const key of ['tokens.$description','tokens.group.$description','tokens.group.x.$deprecated'])
  expect(()=>exportCoreTokens(p)).toThrow(key)
 expect(JSON.parse(exportAuthored(p.authoredTokens,'strict').text)).toEqual(input)
})

it('explains shared roots, conflicting keys and stale imports and keeps the source intact',()=>{
 const input={accent:{base:{$type:'number',$value:1}}}
 const stage=(doc:unknown)=>stageTokenImport(start,JSON.stringify(doc),target)
 const a=stage(input),p=a.apply(start)
 const snapshot=JSON.stringify(p)
 const original={$description:'Portable root',extra:{$type:'number',$value:4}}
 expect(()=>stageTokenImport(p,JSON.stringify(original),target)).toThrow(/layer.*separate Blank/)
 expect(JSON.parse(exportAuthored(stage(original).apply(start).authoredTokens,'strict').text).$description).toBe('Portable root')
 expect(()=>stageTokenImport(p,JSON.stringify(input),target)).toThrow(/accent.*separate Blank/)
 expect(()=>a.apply(p)).toThrow(/Stale/)
 expect(JSON.stringify(p)).toBe(snapshot)
})
it('reports both sources of a derived CSS name in either order, then accepts a rename',()=>{
 const font={$type:'typography',$value:{fontFamily:['Inter','sans-serif'],fontWeight:400,fontSize:px(14),lineHeight:1.5,letterSpacing:px(0)}}
 const extra={'font-letter-spacing':{$type:'dimension',$value:px(1)}}
 for(const input of [{font,...extra},{...extra,font}]){
  const plan=stageTokenImport(start,JSON.stringify(input),target)
  const p=plan.apply(start)
  for(const fn of [()=>exportAuthored(p.authoredTokens,'css'),()=>tokenScope(p,[...plan.ids.values()]).css()]){
   expect(fn).toThrow('--font-letter-spacing')
   expect(fn).toThrow('font.$value.letterSpacing')
   expect(fn).toThrow(/ · font-letter-spacing and | and font-letter-spacing\./)
  }
  expect(JSON.parse(exportAuthored(p.authoredTokens,'strict').text)).toEqual(input)
  const next=reviewTokens(p,[{action:'path',id:plan.ids.get('font-letter-spacing')!,path:'tracking'}]).next
  expect(exportAuthored(next.authoredTokens,'css').text).toContain('--tracking: 1px')
 }
})

it('requires explicit disjoint merge and protects every existing definition',()=>{
 const num=($value:number)=>({$value,$type:'number'})
 const base={accent:{base:num(1),nested:{$type:'number',$description:'keep',$extensions:audit,$root:num(5)}}}
 const p=stageTokenImport(start,JSON.stringify(base),target).apply(start)
 const snapshot=structuredClone(p)
 const add={accent:{alt:num(2)}}
 const merge={layer:'Extra',merge:true}
 const preview=previewTokenImport(p,JSON.stringify(add),target)
 expect(preview.shared).toEqual(['accent'])
 expect(preview.additions).toContain('accent.alt')
 expect(preview.protectedPaths).toContain('accent.base')
 expect(()=>stageTokenImport(p,JSON.stringify(add),target)).toThrow(/occupied/)
 const [parent,accent]=p.organization.groups
 const inside=stageTokenImport(p,JSON.stringify(add),{parent:parent.id,merge:true})
 expect(inside.ids.get('accent')).toBe(accent.id)
 expect(authoringIndex(inside.apply(p)).parents.get(inside.ids.get('accent.alt')!)).toBe(accent.id)
 const plan=stageTokenImport(p,JSON.stringify(add),merge)
 const next=plan.apply(p)
 expect(next.authoredTokens).toMatchObject({...p.authoredTokens,accent:{...p.authoredTokens.accent as object,...add.accent}})
 expect(()=>plan.apply(next)).toThrow(/Stale/)
 for(const [patch,part] of [
  [base,'accent.base'],[{accent:num(2)},'token/group'],[{accent:{base:{nested:num(2)}}},'token/group'],
  [{accent:{nested:{$type:'number',$root:num(7)}}},'accent.nested.$root'],
  [{accent:{nested:{$type:'number',$description:'overwrite'}}},'accent.nested.$description'],
  [{accent:{nested:{$type:'number',$extensions:{'org.example.audit':{sequence:[1]}}}}},'accent.nested.$extensions.org.example.audit'],
  [{accent:{nested:{$type:'dimension',extra:{$value:px(4)}}}},'accent.nested.$type'],
 ] as const)expect(()=>stageTokenImport(p,JSON.stringify(patch),merge)).toThrow(part)
 expect(p).toEqual(snapshot)
})
it('maps only explicit subtrees and checks level dependencies before applying',()=>{
 const raw=JSON.stringify({reference:{base:{$type:'number',$value:'{component.a}'}},component:{a:{$type:'number',$value:3}}})
 const levels=(layers:Record<string,'semantic'|'component'|'primitive'>)=>[...authoringIndex(stageTokenImport(start,raw,{...target,layers}).apply(start)).tokens.values()].map(t=>t.info.layer)
 expect(levels({})).toEqual(['primitive','primitive'])
 expect(levels({reference:'component',component:'semantic'})).toEqual(['component','semantic'])
 expect(()=>levels({component:'component'})).toThrow(/reference.base.*component.a.*higher/)
 expect(()=>levels({missing:'component'})).toThrow(/missing/)
 expect(()=>levels({component:'invalid' as 'primitive'})).toThrow(/component/)
 expect(start.authoredTokens).toEqual({})
})
