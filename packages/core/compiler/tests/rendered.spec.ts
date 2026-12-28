import {expect,it} from 'vitest'
import {evaluateRendered} from '../src/editor/validation'

const target={id:'button.primary',x:10,y:0,width:20,height:20,fontSize:18,weight:400,lineHeight:20}
it('uses the effective rectangle and keeps spacing review specific to AA',()=>{
 const next={...target,x:34}
 expect(evaluateRendered(target,[next],'AA').reason).toMatch(/Spacing/)
 expect(evaluateRendered(target,[{...next,x:33.99}],'AA').status).toBe('fail')
 expect(evaluateRendered(target,[next],'AAA').status).toBe('fail')
 expect(evaluateRendered(target,[{...next,x:28}],'AA').reason).toMatch(/Overlapping/)
 expect(evaluateRendered({...target,reason:'Hidden'},[],'AA').status).toBe('notChecked')
})
it('uses computed weights at both text boundaries',()=>{
 for(const [weight,fontSize] of [[400,24],[700,14*96/72]]){
  expect(evaluateRendered({...target,weight,fontSize},[],'AA').textMinimum).toBe(3)
  expect(evaluateRendered({...target,weight,fontSize:fontSize-.01},[],'AA').textMinimum).toBe(4.5)
 }
})
