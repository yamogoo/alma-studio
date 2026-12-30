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
