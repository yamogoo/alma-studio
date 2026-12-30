import {expect,it} from 'vitest'
import {defineConfig,initialize,applyConfiguration,normalizeEditorConfig,generateScale,type ColorScaleProvider} from '../src'
const sample:ColorScaleProvider={
 id:'sample',label:'Sample',adapterVersion:'1',upstream:'local',parameterVersion:1,
 capability:'colorScaleProvider',modes:['light'],parameters:{},inputs:{seed:'color'},outputs:{base:['0']},
 generate:({inputs})=>({families:{base:{0:inputs.seed}}})
}
it('accepts empty host capability lists and keeps executable modules out of project data',()=>{
 const original=initialize({starter:'empty',platformEnabled:false}).config
 const host=defineConfig({modules:{colorScaleProviders:[sample],cardImages:true}})
 expect(defineConfig({modules:{colorScaleProviders:[]}}).modules.colorScaleProviders).toEqual([])
 expect(()=>defineConfig({modules:{colorScaleProviders:[sample,sample]}})).toThrow(/Duplicate/)
 const draft=applyConfiguration(original,host)
 expect(draft.modules).toEqual({cardImages:true})
 expect(draft.themes).toEqual(original.themes)
 expect(()=>normalizeEditorConfig({...draft,modules:host.modules})).toThrow(/modules/)
})
it('validates typed inputs, native keys, options and results before commit',()=>{
 const request={mode:'light' as const,inputs:{seed:'#0183AE'},parameters:{}}
 expect(generateScale(sample,request).families.base['0']).toBe('#0183AE')
 expect(()=>generateScale(sample,{...request,mode:'dark'})).toThrow()
 expect(()=>generateScale(sample,{...request,inputs:{seed:'not a color'}})).toThrow()
 expect(()=>generateScale({...sample,generate:()=>({families:{base:{1:'#0183AE'}}})},request)).toThrow()
 expect(()=>generateScale({...sample,generate:()=>({families:{base:{0:'var(--hidden)'}}})},request)).toThrow()
})
