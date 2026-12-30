import {it,expect} from 'vitest'
import {addOriginal,applyScale,reviewScale,overrideStep,changeOriginal,makeManual,scaleStatus,originalPath,scalePath,effectiveSteps,
 addTheme,editThemeStructure,authoredTheme,unboundChannels,initialize,buildTheme,readRegistry,exportTokenDocument,importTokenDocument,type ColorScaleProvider} from '../src'
import {generateColors,generateColorRoles} from '../src/editor/domain'
const provider:ColorScaleProvider={
 capability:'colorScaleProvider',label:'Identity',id:'identity',adapterVersion:'1',upstream:'local',parameterVersion:1,
 modes:['light','dark'],inputs:{seed:'color'},parameters:{},outputs:{accent:['0','9']},
 generate:({inputs})=>({families:{accent:{0:'#FFFFFF',9:inputs.seed}}})
}
it('keeps reference-only seeds independent from semantic roles and archetypes',()=>{
 const config=initialize({starter:'empty',platformEnabled:false}).config
 const colors=config.colors
 const before=JSON.stringify([config.themes,config.components,generateColorRoles(colors)])
 const source=addOriginal(colors,'Grass','#BAD940')
 const plan=reviewScale(colors,{scope:'',label:'Manual',manual:{low:'#101010',0:'#FFFFFF'}})
 expect(colors.referenceScales!.scales).toEqual([])
 applyScale(colors,plan)
 expect(generateColors(colors).filter(row=>row.id===source.id)).toHaveLength(1)
 expect(generateColors(colors).some(row=>row.name==='grass/500')).toBe(false)
 expect(JSON.stringify([config.themes,config.components,generateColorRoles(colors)])).toBe(before)
 const remove=reviewScale(colors,{id:plan.scale.id,scope:'',label:'Manual',manual:{low:'#333333'}})
 expect(()=>applyScale(colors,remove,{disabled:true,ref:scalePath(plan.scale,'manual/0')})).toThrow(/Replace/)
 changeOriginal(colors,source.id,'#123456',[])
 expect(()=>applyScale(colors,remove,{})).toThrow(/changed/)
})
it('retains commits across module removal, staleness and conversion to manual data',()=>{
 const colors=initialize({starter:'empty'}).config.colors
 const source=addOriginal(colors,'Grass','#BAD940')
 const input={label:'Lime',scope:'',provider:'identity',inputs:{seed:source.id},parameters:{},mode:'light' as const}
 const plan=reviewScale(colors,input,[provider])
 applyScale(colors,plan)
 const id=plan.scale.id
 const step=()=>colors.referenceScales!.scales[0].scopes['']
 const current=()=>effectiveSteps(step())[1]
 overrideStep(colors,id,'','accent/9','#AA8877')
 changeOriginal(colors,source.id,'#334455',[provider])
 expect(current()).toMatchObject({value:'#AA8877',generated:'#334455'})
 changeOriginal(colors,source.id,'#4CA2FF',[])
 expect(current()).toMatchObject({value:'#AA8877',generated:'#334455'})
 expect(scaleStatus(colors,step(),[])).toEqual({state:'missing',stale:true})
 expect(scaleStatus(colors,step(),[{...provider,upstream:'other'}]).state).toBe('incompatible')
 const draft=reviewScale(colors,{...input,id},[provider])
 expect(current().generated).toBe('#334455')
 applyScale(colors,draft)
 overrideStep(colors,id,'','accent/9')
 expect(current().value).toBe('#4CA2FF')
 makeManual(colors,id,'')
 expect(current().value).toBe('#4CA2FF')
 expect(step().recipe).toBeUndefined()
})
it('exports and restores independent references and diagnoses stale input',()=>{
 const config=initialize({starter:'empty',platformEnabled:false}).config
 const colors=config.colors
 const [light,dark]=addTheme(config,'Canvas',['light','dark'])
 const source=addOriginal(colors,'Grass','#BAD940')
 const a=reviewScale(colors,{label:'Green',scope:light,provider:'identity',mode:'light',inputs:{seed:source.id},parameters:{}},[provider])
 applyScale(colors,a)
 applyScale(colors,reviewScale(colors,{label:'Green',scope:dark,id:a.scale.id,provider:'identity',mode:'dark',inputs:{seed:source.id},parameters:{}},[provider]))
 overrideStep(colors,a.scale.id,light,'accent/9','#CDEC5D')
 for(const label of ['Original','Step'])editThemeStructure(config,light,{kind:'color',label})
 const axes=config.axes!
 const [original,step]=unboundChannels(authoredTheme(axes,light)!,axes.appearance[light])
 const path=scalePath(a.scale,'accent/9')
 for(const id of [light,dark])axes.appearance[id].colorOverrides={[original]:originalPath(source),[step]:path}
 const options={appearanceIds:[light,dark]}
 const get=()=>readRegistry(config,'srgb',options)
 const token=get().tokens.find(row=>row.metadata.id==='colors/primitive/'+path)
 expect(Object.keys(token!.variants!.appearance!)).toEqual(expect.arrayContaining([light,dark]))
 expect(importTokenDocument(exportTokenDocument(config,options)).colors.referenceScales).toEqual(colors.referenceScales)
 changeOriginal(colors,source.id,'#442255',[])
 expect(get().diagnostics.some(issue=>issue.message.includes('saved steps'))).toBe(true)
 expect(buildTheme(config,dark).generated.colors.find(row=>row.name===path)!.hex).toBe('#BAD940')
})

import {reviewThemeDeletion,prepareThemeDeletion,removeReferenceScale,colorConsumers} from '../src'
it('opens an original-only workspace with zero roles, themes and components',()=>{
 let {config}=initialize({starter:'empty',platformEnabled:false})
 for(const owner of ['alma-frost','alma']){
  const plan=reviewThemeDeletion({config},owner)
  config=prepareThemeDeletion({config},plan,Object.fromEntries(plan.uses.map(use=>[use.key,null])))
 }
 config.colors.sources=[]
 config.colors.roles={}
 delete config.colors.light
 delete config.colors.dark
 config.themes.gradients={}
 if(config.themes.default?.meta)config.themes.default.meta.gradient={}
 for(const name of ['gray','grass','red','green','orange','blue'])addOriginal(config.colors,name,'#BAD940')
 const plan=reviewScale(config.colors,{scope:'',label:'Custom',manual:{1:'#112233',10:'#FFFFFF'}})
 applyScale(config.colors,plan)
 const saved=initialize({draft:{version:1,config}}).config
 const view=buildTheme(saved,'')
 expect(view.generated.colors).toHaveLength(8)
 expect(view.generated.colorRoles).toEqual([])
 expect(view.generated.theme).toEqual([])
 const [id]=addTheme(saved,'First',['light'])
 expect(()=>exportTokenDocument(saved,{appearanceIds:[id]})).not.toThrow()
 const doc={config:saved,external:{binding:scalePath(plan.scale,'manual/10')}}
 expect(colorConsumers(doc,[scalePath(plan.scale,'manual/1')])).toEqual([])
 expect(()=>removeReferenceScale(saved.colors,plan.scale.id,doc,JSON.stringify(doc))).toThrow(/Replace/)
 doc.external.binding=originalPath(saved.colors.sources[0])
 removeReferenceScale(saved.colors,plan.scale.id,doc,JSON.stringify(doc))
 expect(saved.colors.sources).toHaveLength(6)
})

import {nativeOklch} from '../src/editor/referenceColors'
it('preserves fractional coordinates and alpha from native CSS colors',()=>{
 expect(nativeOklch('color(display-p3 1 1 1 / 0.9286)').components[0]).toBe(1)
 expect(nativeOklch('#FFFFFF').components[0]).toBe(1)
 expect(nativeOklch('oklch(99.2% 0.0041 120.4 / 0.54321)')).toEqual({
  colorSpace:'oklch',components:[0.992,0.0041,120.4],alpha:0.54321,
 })
})

import {colorScalesCss} from '../src/editor/dtcg/css'
it('uses unique seed IDs in public CSS even when Classic shares the gray palette',()=>{
 const {colors}=initialize({}).config
 addOriginal(colors,'Spring','#BAD940')
 const css=()=>colorScalesCss(generateColors(colors),generateColorRoles(colors))
 const before=css()
 expect(before).toContain('seed-action')
 expect(before).toContain('seed-neutral')
 colors.sources.at(-1)!.label='Green'
 expect(css()).toEqual(before)
})

import {tokenRegistry,prepareRegistry,resolvePackage,registryTypeScript} from '../src/tokens'
it('delivers a single selected appearance with no invented sibling or one-context modifier',()=>{
 const {config}=initialize({starter:'empty',platformEnabled:false})
 const [id]=addTheme(config,'Canvas',['light'])
 const source=addOriginal(config.colors,'Spring','#BAD940')
 editThemeStructure(config,id,{kind:'color',label:'Direct'})
 const mode=config.axes!.appearance[id]
 mode.colorOverrides[unboundChannels(authoredTheme(config.axes!,id)!,mode)[0]]=originalPath(source)
 const registry=tokenRegistry(config,'oklch',{appearanceIds:[id]})
 const pkg=prepareRegistry(registry,{prefix:'alma'})
 expect(pkg.resolver.modifiers.appearance).toBeUndefined()
 expect(resolvePackage(pkg,{appearance:id})).toEqual(resolvePackage(pkg))
 expect(()=>resolvePackage(pkg,{appearance:'absent'})).toThrow()
 expect(registryTypeScript(registry,{prefix:'alma'})).toContain('seed')
})

it('does not enroll an existing same-named role or either of two archetypes',()=>{
 const {config}=initialize({starter:'empty',platformEnabled:false})
 const [id]=addTheme(config,'Canvas',['light'])
 editThemeStructure(config,id,{kind:'color',label:'Grass'})
 for(const label of ['Rail','Other'])editThemeStructure(config,id,{kind:'archetype',label})
 const state=()=>JSON.stringify([config.axes,config.components,config.themes,generateColorRoles(config.colors)])
 const before=state()
 const seed=addOriginal(config.colors,'Grass','#BAD940')
 for(const label of ['Garden','Second']){
  const plan=reviewScale(config.colors,{label,scope:id,provider:'identity',mode:'light',inputs:{seed:seed.id},parameters:{}},[provider])
  applyScale(config.colors,plan)
  expect(()=>reviewScale(config.colors,{label,id:plan.scale.id,scope:id,provider:'identity',mode:'light',inputs:{seed:plan.scale.id},parameters:{}},[provider])).toThrow(/source/)
 }
 expect(state()).toBe(before)
 const saved=JSON.stringify(config.colors)
 const broken={...provider,generate:()=>{throw Error('Generation failed')}}
 expect(()=>changeOriginal(config.colors,seed.id,'#123456',[broken])).toThrow(/failed/)
 expect(JSON.stringify(config.colors)).toBe(saved)
})

it('projects local steps only in their mapped appearance without a fallback to a sibling',()=>{
 const {config}=initialize({starter:'empty',platformEnabled:false})
 const [light,dark]=addTheme(config,'Canvas',['light','dark'])
 const plan=reviewScale(config.colors,{label:'Garden',scope:dark,manual:{low:'#112233'}})
 applyScale(config.colors,plan)
 const path=scalePath(plan.scale,'manual/low')
 const registry=tokenRegistry(config,'oklch',{appearanceIds:[light,dark]})
 const pkg=prepareRegistry(registry,{prefix:'alma'})
 const token=registry.tokens.find(t=>t.metadata.id==='colors/primitive/'+path)!
 expect(token.appearanceOnly).toBe(true)
 expect(Object.keys(token.variants!.appearance!)).toEqual([dark])
 expect(JSON.stringify(resolvePackage(pkg,{appearance:light}))).not.toContain('garden')
 expect(JSON.stringify(resolvePackage(pkg,{appearance:dark}))).toContain('garden')
})

it('reports missing committed steps in their affected scope only',()=>{
 const {config}=initialize({starter:'empty',platformEnabled:false})
 const [light,dark]=addTheme(config,'Canvas',['light','dark'])
 const plan=reviewScale(config.colors,{label:'Garden',scope:dark,manual:{low:'#112233'}})
 applyScale(config.colors,plan)
 config.colors.referenceScales!.scales[0].scopes[dark].generated.families.manual={}
 expect(()=>tokenRegistry(config,'oklch',{appearanceIds:[light]})).not.toThrow()
 expect(()=>tokenRegistry(config,'oklch',{appearanceIds:[dark]})).toThrow(/Missing committed steps for scale garden/)
})
