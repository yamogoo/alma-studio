import {it,expect} from 'vitest'
import {blankProject,reviewSystemInputs,type SystemInputs} from '../src'

function parameters():SystemInputs{
 const swatches={neutral:'#777777',action:'#646484',accent:'#1155aa',info:'#4477ff',danger:'#bb1133',warning:'#cc9911',success:'#328647'}
 return {
  version:1,
  platform:{target:'desktop',adapter:'alma',carrier:'desktop',previewMode:'light',interaction:{minTargetSize:36}},
  foundations:{profile:'desktop',density:'comfortable',spacingBase:1,sizingBase:1,radiusBase:8,strokeBase:1,elevation:'soft',
   alphaSteps:[0,4,8,12,16,24,32,38,40,48,64,72,80,88,92,96,100]},
  colors:{profile:'hct',steps:[0,25,50,100,200,300,400,500,600,700,800,900,950,975,1000],
   supplementalTones:['accent/550'],sources:Object.entries(swatches).map(([id,hex])=>({id,name:id,role:id,hex}))},
  typography:{sansFont:'Inter',displayFont:'Inter',monoFont:'Mono',baseSize:16,scale:1.25,lineHeightMode:'grid-4',
   enabledRoles:['display','heading','title','subhead','body','label','caption','code'],weights:{regular:400,medium:500,semiBold:600,bold:700}},
  geometry:{dimensions:[{path:'icon.md.size',density:'compact',reference:'sizing/2'}]},
  appearance:{code:true,backgrounds:'alma',strictContrast:'AA',states:['default','hover','pressed','focused','selected','disabled'],
   pattern:{hover:1,pressed:1,focused:1,disabledOpacity:38,strategy:'auto'},transparency:{preset:'opaque',categoryRules:{},overrides:{}},
   opacityStep:38,bindings:[{id:'canvas/background',light:'neutral/25',dark:'neutral/950'}],exceptions:{},applications:{},roles:{}}
 }
}

it('stages a custom system, preserving the destination and the reviewed configuration until commit',()=>{
 const inputs=parameters(),project=blankProject()
 const before=structuredClone(inputs)
 const plan=reviewSystemInputs(project,inputs)
 expect(plan.summary.tokens).toBeGreaterThan(500)
 expect(inputs).toEqual(before)
 expect(project).toEqual(blankProject())
 plan.config.typography.baseSize=100
 const result=plan.apply(project)
 expect(result.systemPresetId).toBe('custom')
 expect(result.typography.baseSize).toBe(16)
 expect(result.platform.enabled).toBe(false)
 expect(result.typography.readingProfile).toBe('desktop')
 expect(result.axes?.density.compact.icon.md.size).toBe('sizing/2')
 expect(result.components.consumerScope).toBe('disconnected')
 expect(result.themes.aliases.find(a=>a.id==='canvas/background')).toMatchObject({light:'neutral/25',lightOrigin:'user'})
 expect(()=>plan.apply(blankProject(true))).toThrow(/Stale/)
},60000)

it('rejects non-empty targets, embedded projects, invalid overrides and unknown owners',()=>{
 const project=blankProject(true),input=parameters()
 const review=(change:Partial<SystemInputs>)=>reviewSystemInputs(project,{...input,...change})
 expect(()=>review({config:{}} as Partial<SystemInputs>)).toThrow(/version 1/)
 expect(()=>review({geometry:{dimensions:[{path:'unknown.md.height',reference:'sizing/3'}]}})).toThrow(/geometry path/)
 expect(()=>review({geometry:{dimensions:[{path:'icon.md.size',reference:'radius/3'}]}})).toThrow(/geometry reference/)
 expect(()=>review({geometry:{overrides:[{id:'component/product/button',reference:'radius/2'}]}})).toThrow(/override/)
 expect(()=>review({appearance:{...input.appearance,opacity:{foo:'opacity/123'}}})).toThrow(/opacity reference/)
 expect(()=>review({appearance:{...input.appearance,bindings:[...input.appearance.bindings,...input.appearance.bindings]}})).toThrow(/Duplicate binding/)
 project.organization.groups.push({id:'mine',kind:'layer',label:'Owned',tokens:[]})
 expect(()=>review({})).toThrow(/blank destination/)
 expect(project.organization.groups[0].label).toBe('Owned')
})
