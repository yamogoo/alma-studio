import { describe, expect, it } from 'vitest'
import { copyFlowNodes, flowTarget, insertDecision, removeFlowNodes, validateFlow, type Flow, type FlowContext } from '../src/editor/workbench/product/contracts/flow'

const context: FlowContext = {
  instances: ['idle','success','error'].map(id => ({ id, screen: id === 'success' ? 'home' : 'login', app: 'account' })),
  event: (_, id) => id === 'submit',
  binding: (_, id) => id === 'login',
  condition: () => true, motion: () => false,
}
const original: Flow = { id: 'auth', name: 'Sign in', entry: 'idle', decisions: [],
  connections: [{ id: 'go', source: 'idle', target: 'success', transition: {kind: 'runtime', binding: 'login'} }] }
const draft = insertDecision(original, 'go', { id: 'check', x: 100, y: -5, condition: { equals: ['signedIn', true] } }, 'yes')
const ready: Flow = { ...draft, connections: [...draft.connections, { id: 'no', source: 'check', target: 'error', branch: 'false' }] }
const reasons = (f: Flow) => validateFlow(f, context).map(i => i.reason)

describe('Sheet flow transformations', () => {
  it('preserves the target on insertion and never invents a false target or a second executor', () => {
    expect(original.connections[0].target).toBe('success')
    expect(draft.connections[0].target).toBe('check')
    expect(draft.connections[1]).toEqual({ id: 'yes', source: 'check', target: 'success', branch: 'true' })
    expect(reasons(draft)).toEqual(['Missing false branch'])
    expect(reasons(ready)).toEqual([])
    expect(flowTarget(ready, 'go', () => true)?.target).toBe('success')
    expect(flowTarget(ready, 'go', () => false)?.target).toBe('error')
    expect(flowTarget(ready, 'yes', () => true)).toBeUndefined()
  })
  it('keeps documentation inert, including incomplete branches', () => {
    const doc = structuredClone(draft)
    doc.connections[0].transition = { kind: 'documentation' }
    expect(flowTarget(doc,'go', () => { throw Error('must not read') })).toBeUndefined()
    expect(reasons(doc)).toEqual([])
  })
  it('handles nested branches, retry navigation and decision cycles separately', () => {
    const nested = insertDecision(ready, 'no', { id:'retry', x:0, y:0, condition:{equals:['retryAllowed',true]} }, 'fail')
    nested.connections.push({ id:'retryNo', source:'retry', branch:'false', target:'idle' })
    expect(reasons(nested)).toEqual([])
    expect(flowTarget(nested,'go', () => false)?.trail).toEqual(['go','no','retryNo'])
    nested.connections.at(-1)!.target = 'check'
    expect(reasons(nested)).toContain('Automatic decision cycle')
    expect(() => flowTarget(nested,'go', () => false)).toThrow(/cycle/)
  })
  it('remaps only internal connections, pruning incident edges on delete', () => {
    let counter = 0
    const group = copyFlowNodes(ready,new Map([['idle','i'],['success','s']]),new Set(['check']),()=> 'copy'+ ++counter,10)
    expect(group.connections.map(e=>[e.source,e.target])).toEqual([['i','copy1'],['copy1','s']])
    expect(group.decisions[0].x).toBe(110)
    expect(removeFlowNodes(ready,new Set(['check'])).connections).toEqual([])
    expect(removeFlowNodes(ready,new Set(['idle'])).entry).toBeUndefined()
  })
  it('rejects broken endpoints, competing executors, invalid references and foreign applications', () => {
    expect(reasons({...original, connections:[{...original.connections[0],target:'missing'}]})[0]).toMatch(/endpoint/)
    expect(reasons({...original, connections:[...original.connections,{...original.connections[0],id:'other'}]})).toContain('Missing or duplicate transition trigger')
    expect(validateFlow(ready,{...context,binding:()=>false}).some(d=>d.reason.includes('runtime binding'))).toBe(true)
    expect(validateFlow(ready,{...context,instances:context.instances.map(i=>i.id==='error'?{...i,app:'another'}:i)}).some(d=>d.reason.includes('scopes'))).toBe(true)
  })
})
