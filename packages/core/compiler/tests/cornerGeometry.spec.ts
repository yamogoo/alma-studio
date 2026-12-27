import {it,expect} from 'vitest'
import {resolveCorner,cornerGeometry,mergeCorners,cornerCss} from '@alma-tokens/tokens/corners'
import {initialize,normalizeEditorConfig,readRegistry} from '../src'
import {applyConfiguration} from '../src/editor/configuration'
it('preserves disabled, unsupported, pill and concave recipes',()=>{
 const settings={enabled:true,normalizeRadius:true,curvature:2}
 expect(cornerCss(undefined,'alma')).toBe('')
 expect(resolveCorner(settings,'button',24,()=>false).radius).toBe(24)
 expect(resolveCorner(settings,'button',24,v=>v==='superellipse(2)').radius).toBeCloseTo(44.18,1)
 expect(resolveCorner(settings,'button',24,()=>true,48,32).radius).toBe(16)
 for(const curvature of [1,-1,0,4,'notch','square'] as const)
   expect(resolveCorner({...settings,curvature},'input',12,()=>true).radius).toBeCloseTo(12)
 expect(()=>mergeCorners({curvature:Infinity})).toThrow()
 expect(()=>mergeCorners({locked:true},{curvature:2})).toThrow()
})
it('keeps ProductDS sparse and exposes experimental metadata only when enabled',()=>{
 const {config}=initialize({})
 config.foundations.cornerGeometry={enabled:true,curvature:2}
 const next=applyConfiguration(config,{cornerGeometry:{normalizeRadius:true,components:{input:{curvature:'notch'}}}})
 const roundtrip=normalizeEditorConfig(JSON.parse(JSON.stringify(next)))
 expect(cornerGeometry(roundtrip)).toEqual({enabled:true,curvature:2,normalizeRadius:true,components:{input:{curvature:'notch'}}})
 expect(readRegistry(roundtrip).cornerGeometry).toEqual(cornerGeometry(next))
 expect(config.themes.default?.geometry?.cornerGeometry).toBeUndefined()
})
