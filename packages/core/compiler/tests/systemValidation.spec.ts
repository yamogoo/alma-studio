import {it,expect} from 'vitest'
import {initialize,validateSystem,compareValidation,requiredContrastIssue,textContrastMinimum,targetSizeStatus,type AuditInput} from '../src'

function source():AuditInput{
 return {config:initialize({revision:45}).config,profile:'live',revision:'working',scope:'core',coreRevision:'45'}
}
it('keeps actual colors, ratio, mode, exemptions and independent checks on a detached snapshot',()=>{
 const input=source()
 const before=JSON.stringify(input.config)
 const report=validateSystem(input)
 expect(JSON.stringify(input.config)).toBe(before)
 expect(report.coverage.theme?.status).toBe('pass')
 expect(report.coverage.export?.status).toBe('notApplicable')
 expect(report.counts.exempt).toBeGreaterThan(0)
 const popovers=report.matrix.filter(row=>row.background.includes('/popover/')&&row.status!=='exempt')
 expect(popovers.length).toBeGreaterThan(0)
 expect(popovers.every(row=>row.effective&&row.ratio!==null)).toBe(true)
 expect(new Set(report.matrix.map(row=>row.appearance)).size).toBe(Object.keys(input.config.axes!.appearance).length)
 expect(report.findings.find(row=>row.rule==='assistive')?.status).toBe('notChecked')
 expect(report.matrix.every(row=>row.ratio!==null||!row.effective)).toBe(true)
},60000)
it('blocks dependents when a real registry loses a referenced token and rejects missing release evidence',()=>{
 const input=source()
 input.profile='release'
 const report=validateSystem(input,registry=>({...registry,tokens:registry.tokens.slice(1).map((token,i)=>i?token:{...token,value:{alias:'missing'}})}))
 expect(report.gate).toBe('blocked')
 expect(report.findings.some(f=>f.path==='missing'&&f.affected.length>0)).toBe(true)
 expect(report.coverage.export?.status).toBe('blocked')
 expect(report.coverage.recipes?.status).toBe('blocked')
 expect(report.coverage.theme?.status).toBe('pass')
 expect(report.findings.some(f=>f.rule==='interaction'&&f.blocking)).toBe(true)
 expect(compareValidation(report,report).added).toEqual([])
 expect(()=>compareValidation(report,{...report,scope:'other'})).toThrow()
},90000)
it('retains pinned provenance, resolves the historic registry and checks recipe samples',()=>{
 const input={...source(),config:initialize({}).config,coreRevision:'44',revision:'rev-9',scope:'store',profile:'product' as const,
 productIssues:[{code:'slot',address:'slot.a',reason:'Missing required child'}]}
 const report=validateSystem(input,r=>r)
 expect(report.coverage.export?.status).toBe('pass')
 expect(report.matrix.some(r=>r.consumers?.includes('Button'))).toBe(true)
 expect(report.recipes.length).toBeGreaterThan(0)
 expect(report.coverage.recipes?.range).toBe('representative')
 expect(report.findings.some(f=>f.path==='slot.a'&&f.blocking)).toBe(true)
 expect(report.coreRevision).toBe('44')
},90000)
it('keeps WCAG text and target policies distinct and refuses unknown required contrast',()=>{
 expect(textContrastMinimum(23,400,'AA')).toBe(4.5)
 expect(textContrastMinimum(24,400,'AAA')).toBe(4.5)
 expect(textContrastMinimum(19,700,'AA')).toBe(3)
 expect(targetSizeStatus(24,24,'AA')).toBe('pass')
 expect(targetSizeStatus(24,24,'AAA')).toBe('fail')
 expect(targetSizeStatus(20,32,'AA','spacing')).toBe('needsReview')
 expect(targetSizeStatus(NaN,24,'AA')).toBe('notChecked')
 expect(requiredContrastIssue({required:true,status:'unchecked'})).toBe(true)
 expect(requiredContrastIssue({required:true,status:'exempt'})).toBe(false)
 expect(requiredContrastIssue({required:false,status:'fail'})).toBe(false)
})
