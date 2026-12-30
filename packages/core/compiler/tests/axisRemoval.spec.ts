import {it,expect} from 'vitest'
import {initialize} from '../src'
import {addElement,createArchetype} from '../src/editor/themeDefinitions'
import {enableAxis,attachOption,attachCoordinate,ownerMatrix,geometryRoot,geometryPath,contextPath} from '../src/editor/themeFacets'
import {reviewAxisRemoval} from '../src/editor/axisRemoval'
import {projectAxis,removalScopes} from '../src/editor/axisProjection'

function setup(){
 const {config}=initialize({revision:53})
 const owner=createArchetype(config,'Rail')
 const base=addElement(config,owner,'Thumb',['background'],'neutral/100')+'/background'
 addElement(config,owner,'Track',['background'],'neutral/300')
 const axis='variant-accent' as const
 enableAxis(config,owner,axis,'Акцент')
 const warm=attachOption(config,owner,axis,'Warm','','warm',{[base]:{light:'neutral/100',dark:'neutral/900'}})
 return {config,owner,axis,base,warm,choices:[{owner,axis}]}
}

it('does not silently choose a sparse survivor or merge independent same-named axes',()=>{
 const {config,owner,axis,warm}=setup()
 const other=createArchetype(config,'Other')
 enableAxis(config,other,'variant-ink','Акцент')
 expect(removalScopes(config,owner,axis).find(s=>s.owner===other)?.axis).toBe('variant-ink')
 const cool=attachOption(config,owner,axis,'Cool','')
 enableAxis(config,owner,'intent')
 const vivid=attachOption(config,owner,'intent','Vivid',warm)
 const second=attachCoordinate(config,owner,{...ownerMatrix(config,owner)!.pairs[cool],intent:'vivid'},cool)
 const snapshot=JSON.stringify(config)
 const plan=projectAxis(config,{owner,axis})
 expect(plan.target).toBeUndefined()
 expect(plan.groups[1].rows).toEqual([vivid,second])
 const decision=projectAxis(config,{owner,axis,survivors:{'intent/vivid':second}})
 expect(decision.target!.pairs['intent/vivid'].rowId).toBe(second)
 expect(JSON.stringify(config)).toBe(snapshot)
})

it('requires a decision for a static recipe, rejects unknown and pinned uses and preserves the original project',()=>{
 const {config,choices,base,warm,axis,owner}=setup()
 const from=contextPath(base,warm)
 config.components.recipeOverrides={version:1,appearances:{light:{Button:[{when:{size:'md'},set:{root:{color:{token:from}}}}]}}}
 const snapshot=JSON.stringify(config)
 const input={config,choices,reviewed:true}
 const blocked=reviewAxisRemoval({...input,consumers:[{owner,axis},{unknown:from},{pinned:true,token:from}]})
 expect(blocked.candidate).toBeUndefined()
 expect(blocked.conflicts.join(' ')).toMatch(/runtime input/)
 expect(blocked.conflicts.join(' ')).toMatch(/unknown/)
 expect(blocked.conflicts.join(' ')).toMatch(/pinned|token/)
 expect(blocked.consumers).toHaveLength(1)
 const plan=reviewAxisRemoval({...input,decisions:{[blocked.consumers[0].at]:'adopt'}})
 expect(plan.conflicts).toEqual([])
 expect(plan.samples.find(s=>s.from===from)?.changed).toBe(true)
 expect(ownerMatrix(plan.candidate!,owner)).toBeUndefined()
 expect(plan.candidate!.components.recipeOverrides!.appearances.light.Button[0].set.root.color).toEqual({token:base})
 expect(JSON.stringify(config)).toBe(snapshot)
},120000)

it('promotes one reviewed row to scalar and preserves its complete paint',()=>{
 const {config,owner,axis,base,warm}=setup()
 const plan=reviewAxisRemoval({config,choices:[{owner,axis,preferred:'warm'}],reviewed:true})
 expect(plan.conflicts).toEqual([])
 expect(plan.samples.find(s=>s.from===contextPath(base,warm))?.changed).toBe(false)
 expect(plan.candidate?.themes.extended.roles.find(r=>r.path==='rail/thumb')?.values.background?.dark).toBe('neutral/900')
},90000)

it('preserves the numeric geometry channel when projecting a local Gap axis',()=>{
 const {config}=initialize({revision:53})
 const owner=geometryRoot+'view'
 const axis='variant-gap'
 enableAxis(config,owner,axis,'Gap')
 const row=attachOption(config,owner,axis,'Wide','')
 const id=geometryPath(owner,owner+'/gap/size/md',row)
 const plan=reviewAxisRemoval({config,choices:[{owner,axis}],reviewed:true})
 expect(plan.conflicts).toEqual([])
 expect(plan.samples.find(s=>s.from===id)?.changed).toBe(false)
 expect(plan.candidate?.components.variants).toBeUndefined()
},90000)

import {reuseTheme} from '../src/editor/themeReuse'
import {treeRoot} from '../src/editor/themeTree'
import {initialContext} from '../src/editor/themeFacets'
import {updateVisualPolicy,setVariantValue,visualId} from '../src/editor/visualStates'

it.each(['controlSurface','itemSurface','cardSurface','inputSurface'])('keeps named initial pairs while authoring a local axis on %s',family=>{
 const {config}=initialize({revision:53})
 const id='archetypes/'+family
 const before=JSON.stringify(config)
 const {candidate, id:owner}=reuseTheme({config,directory:[{id:treeRoot,label:'Root',tokens:[id]}],id,action:family==='cardSurface'?'duplicate':'extend',label:'New '+family})
 const first=initialContext(ownerMatrix(candidate,owner))
 const keys=Object.keys(ownerMatrix(candidate,owner)!.pairs)
 const axis='variant-prominence'
 enableAxis(candidate,owner,axis,'Prominence')
 const high=attachOption(candidate,owner,axis,'High',first)
 expect(high).toBe(first+'/variant-prominence/high')
 const plan=reviewAxisRemoval({config:candidate,choices:[{owner,axis}],reviewed:true})
 expect(plan.conflicts).toEqual([])
 expect(Object.keys(ownerMatrix(plan.candidate!,owner)!.pairs)).toEqual(keys)
 expect(initialContext(ownerMatrix(plan.candidate!,owner))).toBe(first)
 expect(JSON.stringify(config)).toBe(before)
},120000)

it('projects a named preset dimension without changing the owner or its remaining states',()=>{
 const {config}=initialize({revision:53})
 const id='archetypes/cardSurface'
 const {candidate,id:owner}=reuseTheme({config,directory:[{id:treeRoot,label:'Root',tokens:[id]}],id,action:'duplicate',label:'Local panels'})
 const plan=reviewAxisRemoval({config:candidate,choices:[{owner,axis:'intent'}],reviewed:true})
 expect(plan.conflicts.slice(0,5)).toEqual([])
 expect(initialContext(ownerMatrix(plan.candidate!,owner))).toBe('treatment/solid')
 expect(plan.candidate!.themes.extended.tables![owner].channels!.background).toBe(owner+'/treatment/solid/background')
},120000)

it('reviews the exact scope and preserves state targets and Dark links during a two-owner commit',()=>{
 const {config,owner,base,warm,axis}=setup()
 const other=createArchetype(config,'Other')
 addElement(config,other,'Track',['background'],'neutral/200')
 enableAxis(config,other,'variant-ink','Акцент')
 const last=createArchetype(config,'Excluded')
 addElement(config,last,'Track',['border'],'neutral/100')
 enableAxis(config,last,axis,'Акцент')
 const target=contextPath(base,warm)
 const part=target.slice(0,target.lastIndexOf('/'))
 updateVisualPolicy(config,owner,p=>{p.enabled=true;p.active=['hover'];p.rows={[part]:{hover:{independent:true,targets:[target]}}}})
 setVariantValue(config,visualId(target,'hover'),'dark','neutral/800')
 const choices=[{owner,axis,preferred:'warm'},{owner:other,axis:'variant-ink' as const}]
 const plan=reviewAxisRemoval({config,choices,reviewed:true})
 expect(plan.conflicts).toEqual([])
 const facets=plan.candidate!.themes.extended.facets!
 expect(facets[owner].states?.rows?.[owner+'/thumb'].hover?.values?.[base].dark).toBe('neutral/800')
 expect(facets[other].matrix).toBeUndefined()
 expect(facets[last]).toEqual(config.themes.extended.facets![last])
},120000)

it('retains the independent linked source for a static recipe only after verifying every appearance',()=>{
 const {config,choices,base,warm,owner}=setup()
 const other=createArchetype(config,'Other')
 const source=addElement(config,other,'Ink',['background'],'neutral/800')+'/background'
 const matrix=ownerMatrix(config,owner)!
 matrix.pairs[warm].copy![base]={light:source,dark:source}
 const from=contextPath(base,warm)
 config.components.recipeOverrides={version:1,appearances:{light:{Button:[{when:{size:'md'},set:{root:{color:{token:from}}}}]}}}
 const input={config,choices,reviewed:true}
 const before=JSON.stringify(config)
 const preview=reviewAxisRemoval(input)
 expect(preview.consumers[0].local).toBe(source)
 expect(preview.candidate).toBeUndefined()
 const applied=reviewAxisRemoval({...input,decisions:{[preview.consumers[0].at]:'local'}})
 expect(applied.conflicts).toEqual([])
 expect(applied.consumers[0].before).toEqual(applied.consumers[0].after)
 expect(applied.candidate!.components.recipeOverrides!.appearances.light.Button[0].set.root.color).toEqual({token:source})
 const rebind=reviewAxisRemoval({...input,decisions:{[preview.consumers[0].at]:'bind:'+source}})
 expect(rebind.conflicts).toEqual([])
 expect(rebind.consumers[0].to).toBe(source)
 expect(JSON.stringify(config)).toBe(before)
},120000)
