import { copy, validId, type Condition, type Diagnostic, type Value } from './model'
import { test } from './binding'

export type FlowPort = 'top' | 'right' | 'bottom' | 'left'
export type BranchPort = 'true' | 'false'
export type Transition =
  | { kind: 'documentation' }
  | { kind: 'snapshot'; event: string }
  | { kind: 'runtime'; binding: string }

export interface Connection {
  id: string
  source: string
  target: string
  branch?: BranchPort
  port?: FlowPort
  label?: string
  motion?: string
  // Only an instance can initiate a transition. Decisions continue that transition.
  transition?: Transition
}

export interface Decision {
  id: string
  x: number
  y: number
  label?: string
  condition?: Condition
}

export interface Flow {
  id: string
  name: string
  entry?: string
  decisions: Decision[]
  connections: Connection[]
}

export interface FlowEndpoint {
  id: string
  app?: string
  screen: string
}

export interface FlowContext {
  instances: readonly FlowEndpoint[]
  event: (source: FlowEndpoint, event: string) => boolean
  binding: (source: FlowEndpoint, binding: string, target: FlowEndpoint) => boolean
  condition: (source: FlowEndpoint, condition: Condition) => boolean
  motion: (id: string) => boolean
}

function requireId(id: string, taken: Set<string>) {
  if (!validId(id) || taken.has(id)) throw Error('Invalid or duplicate flow identity · ' + id)
  taken.add(id)
}

function indexFlow(flow: Flow, instances: readonly FlowEndpoint[]) {
  const taken = new Set<string>()
  requireId(flow.id, taken)
  const endpoints = new Map<string, FlowEndpoint>()
  const decisions = new Map<string, Decision>()
  const branches = new Map<string, Partial<Record<BranchPort, Connection>>>()
  for (const item of instances) {
    requireId(item.id, taken)
    endpoints.set(item.id, item)
  }
  for (const node of flow.decisions) {
    requireId(node.id, taken)
    if (!Number.isFinite(node.x) || !Number.isFinite(node.y)) throw Error('Invalid decision position')
    decisions.set(node.id, node)
    branches.set(node.id, {})
  }
  for (const edge of flow.connections) {
    requireId(edge.id, taken)
    const routes = branches.get(edge.source)
    if (!routes && !endpoints.has(edge.source) || !decisions.has(edge.target) && !endpoints.has(edge.target))
      throw Error('Missing flow endpoint · ' + edge.id)
    if (routes) {
      if ((edge.branch !== 'true' && edge.branch !== 'false') || routes[edge.branch] || edge.transition)
        throw Error('Invalid or occupied decision port · ' + edge.id)
      routes[edge.branch] = edge
    } else if (edge.branch !== undefined || !edge.transition ||
        !['documentation', 'snapshot', 'runtime'].includes(edge.transition.kind)) {
      throw Error('Invalid transition · ' + edge.id)
    }
  }
  return { endpoints, decisions, branches }
}

/** Navigation cycles across user events are valid. Only uninterrupted decision chains must terminate. */
export function validateFlow(flow: Flow, context: FlowContext): Diagnostic[] {
  const issues: Diagnostic[] = []
  function report(id: string, reason: string, warning = false) {
    issues.push({ code: 'FLOW', address: id, reason, chain: [flow.id, id], fix: 'Review the connection in its Sheet', warning })
  }
  try {
    const { endpoints, decisions, branches } = indexFlow(flow, context.instances)
    const executable = flow.connections.some(e => e.transition && e.transition.kind !== 'documentation')
    if (flow.entry ? !endpoints.has(flow.entry) : executable) report(flow.id, 'Missing entry instance')
    const targets = new Map<string, string[]>()
    const triggers = new Map<string, Set<string>>()
    for (const edge of flow.connections) {
      const list = targets.get(edge.source) ?? []
      list.push(edge.target)
      targets.set(edge.source, list)
      if (edge.motion && !context.motion(edge.motion)) report(edge.id, 'Unavailable motion pattern')
      const t = edge.transition
      if (!t || t.kind === 'documentation') continue
      const source = endpoints.get(edge.source)!
      const key = t.kind === 'snapshot' ? t.event : t.binding
      const used = triggers.get(edge.source) ?? new Set<string>()
      if (!key || used.has(key)) report(edge.id, 'Missing or duplicate transition trigger')
      used.add(key)
      triggers.set(edge.source, used)
      if (t.kind === 'snapshot' && !context.event(source, t.event)) report(edge.id, 'Unavailable public event')
      const seen = new Set<string>()
      const path = new Set<string>()
      function visit(id: string) {
        if (path.has(id)) return report(id, 'Automatic decision cycle')
        if (seen.has(id)) return
        seen.add(id)
        const decision = decisions.get(id)
        if (!decision) {
          const target = endpoints.get(id)!
          if (source.app !== target.app || !source.app && source.screen !== target.screen)
            report(edge.id, 'Incompatible application scopes')
          if (t?.kind === 'runtime' && !context.binding(source, t.binding, target))
            report(edge.id, 'Incompatible runtime binding or route')
          return
        }
        if (!decision.condition || !context.condition(source, decision.condition)) report(id, 'Missing or invalid condition')
        path.add(id)
        for (const branch of ['true', 'false'] as const) {
          const next = branches.get(id)![branch]
          if (!next) report(id, 'Missing ' + branch + ' branch')
          else visit(next.target)
        }
        path.delete(id)
      }
      visit(edge.target)
    }
    if (flow.entry) {
      const reached = new Set([flow.entry])
      for (const id of reached) for (const target of targets.get(id) ?? []) reached.add(target)
      for (const id of targets.keys()) if (!reached.has(id)) report(id, 'Unreachable from entry', true)
    }
  } catch (error) { report(flow.id, String(error)) }
  return issues
}

/** A single replacement for the caller's shared document transaction. */
export function insertDecision(flow: Flow, edgeId: string, decision: Decision, branchId: string): Flow {
  const original = flow.connections.find(e => e.id === edgeId)
  if (!original) throw Error('Missing source connection')
  const taken = new Set([flow.id, ...flow.decisions.map(d => d.id),
    ...flow.connections.flatMap(e => [e.id, e.source, e.target])])
  requireId(decision.id, taken)
  requireId(branchId, taken)
  if (!Number.isFinite(decision.x) || !Number.isFinite(decision.y)) throw Error('Invalid decision position')
  return {
    ...flow, decisions: [...flow.decisions, copy(decision)],
    connections: [...flow.connections.map(e => e === original ? { ...e, target: decision.id } : e),
      { id: branchId, source: decision.id, branch: 'true', target: original.target }],
  }
}

export function removeFlowNodes(flow: Flow, removed: ReadonlySet<string>): Flow {
  const next = { ...flow, decisions: flow.decisions.filter(d => !removed.has(d.id)),
    connections: flow.connections.filter(e => !removed.has(e.source) && !removed.has(e.target)) }
  if (next.entry && removed.has(next.entry)) delete next.entry
  return next
}

/** Copy the induced subgraph only. Instance IDs are allocated by the Sheet clipboard command. */
export function copyFlowNodes(flow: Flow, instances: ReadonlyMap<string,string>,
  selected: ReadonlySet<string>, allocate: () => string, offset: number) {
  const ids = new Map(instances)
  const decisions = flow.decisions.filter(d => selected.has(d.id)).map(node => {
    const id = allocate()
    ids.set(node.id, id)
    return { ...copy(node), id, x: node.x + offset, y: node.y + offset }
  })
  const connections = flow.connections.filter(e => ids.has(e.source) && ids.has(e.target))
    .map(e => ({ ...copy(e), id: allocate(), source: ids.get(e.source)!, target: ids.get(e.target)! }))
  return { decisions, connections }
}

/** Follow one explicit event using the live state. The caller owns the action and navigation. */
export function flowTarget(flow: Flow, edgeId: string, read: (id: string) => Value | undefined) {
  const start = flow.connections.find(e => e.id === edgeId)
  if (!start?.transition || start.transition.kind === 'documentation') return
  let edge = start
  const visited = new Set<string>()
  const trail = [edge.id]
  const outcomes: { id: string; branch: BranchPort }[] = []
  while (true) {
    const node = flow.decisions.find(d => d.id === edge.target)
    if (!node) return { target: edge.target, trail, outcomes }
    if (visited.has(node.id)) throw Error('Automatic decision cycle')
    visited.add(node.id)
    if (!node.condition) throw Error('Missing condition')
    const branch = test(node.condition, read) ? 'true' : 'false'
    const next = flow.connections.filter(e => e.source === node.id && e.branch === branch)
    if (next.length !== 1 || next[0].transition) throw Error('Missing or conflicting ' + branch + ' branch')
    outcomes.push({ id: node.id, branch })
    edge = next[0]
    trail.push(edge.id)
  }
}
