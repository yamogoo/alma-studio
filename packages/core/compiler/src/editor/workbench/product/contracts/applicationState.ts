import { accepts, compatible, copy, get, validId, type Value, type Domain, type Condition } from './model'
import { operands, test } from './rules'
import { fieldChanges, type StateValue, type StateChange } from './stateDiff'
import { sameValue } from '../../../../valueEquality'

export type StateShape = {
  type: 'string' | 'boolean' | 'number' | 'enum' | 'object' | 'array' | 'null' | 'reference'
  initial?: StateValue
  choices?: Value[]
  nullable?: boolean
  optional?: boolean
  readonly?: boolean
  itemKey?: string
  min?: number
  max?: number
}
export type StoreContracts = Record<string, Record<string, StateShape>>
export interface StateField {
  id: string
  name: string
  parent?: string
  description?: string
  capture?: 'include' | 'redact' | 'exclude'
  source: StateShape | { store: string; member: string } | { computed: Condition }
}
export type State = Record<string, StateValue>
export type StatePatch =
  | { field: string; op: 'set' | 'test'; value: StateValue }
  | { field: string; op: 'remove' | 'reset' | 'toggle' }
  | { field: string; op: 'increment'; by: number }
  | { field: string; op: 'insert' | 'replaceItem'; value: StateValue; at?: string | number }
  | { field: string; op: 'removeItem' | 'moveItem' | 'copyItem'; from: string | number; at?: string | number }
  | { field: string; op: 'copy' | 'move'; from: string }
export type StateSchema = { version: number; fields: StateField[] }
export type StateLayer = 'default' | 'scenario' | 'instance' | 'runtime' | 'derived'
export type ResolvedState = { values: State; provenance: Record<string, StateLayer> }
export function stateShape(field: StateField, stores: StoreContracts): StateShape {
  const source = field.source
  if ('computed' in source) return {type:'boolean', readonly:true}
  if (!('store' in source)) return source
  const shape = get(get(stores,source.store),source.member)
  if (!shape) throw Error('Missing public Store field · ' + field.name)
  return shape
}
export function fieldDomain(shape: StateShape): Domain | undefined {
  switch(shape.type) {
    case 'boolean': return {choices:[false,true]}
    case 'enum': return {choices:shape.choices ?? []}
    case 'string': case 'reference': return {choices:[],scalar:'text'}
    case 'number': return {choices:[],scalar:'number'}
  }
}
export function linkStore(field: StateField, store: string, member: string, stores: StoreContracts): StateField {
  if ('computed' in field.source) throw Error('Computed state is read-only')
  const next = {...field,source:{store,member}}
  const before = stateShape(field,stores), after = stateShape(next,stores)
  const a = fieldDomain(before), b = fieldDomain(after)
  if (before.type !== after.type || !!before.nullable !== !!after.nullable || !!before.optional !== !!after.optional ||
    (a && b && (!compatible(a,b) || !compatible(b,a)))) throw Error('Incompatible Store field')
  return next
}

export function statePath(schema: StateSchema, id: string) {
  const path:string[] = [], seen = new Set<string>()
  while (id) {
    const f = schema.fields.find(row => row.id === id)
    if (!f || seen.has(id)) throw Error('Missing or cyclic state reference · ' + id)
    path.unshift(f.name)
    seen.add(id)
    id = f.parent ?? ''
  }
  return path.join('.')
}

const sensitive = /password|passcode|secret|credential|(?:access|refresh|auth|session|api)[_.-]?(?:token|key)|^token$/i
export function assertData(value: unknown, depth = 0): asserts value is StateValue {
  if (depth > 48) throw Error('State nesting limit exceeded')
  if (value === null || typeof value === 'string' || typeof value === 'boolean' || typeof value === 'number' && Number.isFinite(value)) return
  if (!value || typeof value !== 'object' || !Array.isArray(value) && Object.getPrototypeOf(value) !== Object.prototype)
    throw Error('Expected serializable state')
  for (const [key, v] of Object.entries(value)) {
    if (key in Object.prototype || sensitive.test(key)) throw Error('Unsafe state member')
    assertData(v,depth+1)
  }
}
function itemIndex(items: StateValue[], shape: StateShape, at: string | number | undefined, end = false) {
  if (at === undefined && end) return items.length
  const key = shape.itemKey
  const index = key ? items.findIndex(v => v && typeof v === 'object' && !Array.isArray(v) && get(v,key) === at) : at
  if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index >= items.length + Number(end)) throw Error('Unknown array item')
  return index
}
function valid(shape: StateShape, value?: StateValue) {
  if (value === undefined) return !!shape.optional
  assertData(value)
  if (value === null) return shape.nullable || shape.type === 'null'
  if (shape.type === 'array') {
    if (!Array.isArray(value)) return false
    const key = shape.itemKey
    if (key) {
      const ids = value.map(row => row && typeof row === 'object' && !Array.isArray(row) ? get(row,key) : undefined)
      if (ids.some(id => typeof id !== 'string' && typeof id !== 'number') || new Set(ids).size !== ids.length) return false
    }
    return true
  }
  if (shape.type === 'object') return typeof value === 'object' && !Array.isArray(value)
  if (shape.type === 'number' && typeof value === 'number' && (value < (shape.min ?? -Infinity) || value > (shape.max ?? Infinity))) return false
  return accepts(fieldDomain(shape),value)
}

/** Internal IDs are used for storage. Group paths and nested public values are projections. */
export function stateContract(schema: StateSchema, stores: StoreContracts = {}) {
  const fields = new Map(schema.fields.map(f => [f.id,f]))
  const names = new Set<string>(), members = new Set<string>()
  const shapes = new Map<string,StateShape>()
  const defaults: State = {}
  if (!Number.isSafeInteger(schema.version) || schema.version < 1 || fields.size !== schema.fields.length) throw Error('Invalid state schema')
  for (const f of fields.values()) {
    const path = statePath(schema,f.id)
    if (!validId(f.id) || !validId(f.name) || names.has(path)) throw Error('Invalid or duplicate state field · ' + path)
    names.add(path)
    if ('store' in f.source) {
      const member = f.source.store + '.' + f.source.member
      if (members.has(member) || Object.keys(f.source).some(k=>k!=='store' && k!=='member')) throw Error('Competing Store owner · ' + member)
      members.add(member)
    }
    const shape = stateShape(f,stores)
    shapes.set(f.id,shape)
    if ('computed' in f.source) continue
    if (!['string','boolean','number','enum','object','array','null','reference'].includes(shape.type)||
      shape.type==='enum'&&!shape.choices?.length||shape.min!==undefined&&shape.max!==undefined&&shape.min>shape.max)
      throw Error('Invalid field constraints · '+path)
    if (!valid(shape,shape.initial)) throw Error('Invalid default · '+path)
    if (sensitive.test(path) && shape.initial != null && shape.initial !== '') throw Error('Sensitive default prohibited')
    if (shape.initial !== undefined) defaults[f.id] = copy(shape.initial)
  }
  function shape(id:string) {
    const result = shapes.get(id)
    if (!result) throw Error('Unknown field · ' + id)
    return result
  }
  function check(condition:Condition) {
    for (const [ref,values] of operands(condition)) {
      const domain = fieldDomain(shape(ref))
      if (!domain || values.some(value => !accepts(domain,value))) throw Error('Incompatible condition · ' + ref)
    }
    if ('compare' in condition) {
      const [ref,op,value] = condition.compare
      const kind = shape(ref).type
      const allowed = ['exists','isEmpty','notEquals', ...(kind==='number'?['greaterThan','lessThan','greaterThanOrEqual','lessThanOrEqual']:[]),
        ...(kind==='boolean'?['isTrue','isFalse']:[]), ...(kind==='string'?['includes']:[])]
      if (!allowed.includes(op) || (value===undefined)!==['exists','isEmpty','isTrue','isFalse'].includes(op)) throw Error('Invalid operator')
    } else if ('not' in condition) check(condition.not)
    else if ('any' in condition) condition.any.forEach(check)
    else if ('all' in condition) condition.all.forEach(check)
  }
  const derived:StateField[] = [], visited=new Set<string>(), stack=new Set<string>()
  function visit(f:StateField) {
    if (visited.has(f.id)) return
    if (stack.has(f.id)) throw Error('Cyclic derived state')
    if (f.parent && shape(f.parent).type!=='object') throw Error('Invalid state group')
    if ('computed' in f.source) {
      stack.add(f.id)
      check(f.source.computed)
      for (const [id] of operands(f.source.computed)) visit(fields.get(id)!)
      stack.delete(f.id)
      derived.push(f)
    }
    visited.add(f.id)
  }
  fields.forEach(visit)
  function capturable(id:string) {
    const field = fields.get(id)
    if (!field || shape(id).readonly || sensitive.test(statePath(schema,id))) return false
    for (let row:StateField|undefined=field;row;row=row.parent ? fields.get(row.parent) : undefined)
      if (row.capture && row.capture!=='include') return false
    return true
  }
  function apply(base:ResolvedState, patches:readonly StatePatch[], layer:StateLayer):ResolvedState {
    const values={...base.values}, provenance={...base.provenance}
    function write(id:string, next?:StateValue) {
      const s = shape(id)
      if (s.readonly || layer!=='runtime' && !capturable(id) || !valid(s,next)) throw Error('Invalid or protected state · '+id)
      if (next===undefined) delete values[id]
      else values[id]=copy(next)
      provenance[id]=layer
    }
    for (const patch of patches) {
      const id=patch.field, s=shape(id), current=get(values,id)
      if (layer!=='runtime' && !capturable(id)) throw Error('Capture prohibited · '+id)
      switch(patch.op) {
        case 'test': if (!sameValue(current,patch.value)) throw Error('State precondition failed · '+id); break
        case 'set': write(id,patch.value); break
        case 'reset': write(id,get(defaults,id)); provenance[id]='default'; break
        case 'remove': write(id); break
        case 'move': case 'copy':
          if (!capturable(patch.from)) throw Error('Protected source')
          write(id,get(values,patch.from))
          if (patch.op==='move' && id!==patch.from) write(patch.from)
          break
        case 'toggle':
          if (typeof current!=='boolean') throw Error('Expected boolean')
          write(id,!current); break
        case 'increment':
          if (typeof current!=='number'||!Number.isFinite(patch.by)) throw Error('Expected number')
          write(id,current+patch.by); break
        case 'insert': case 'replaceItem': case 'removeItem': case 'moveItem': case 'copyItem': {
          if (!Array.isArray(current)) throw Error('Expected array')
          const items=current.slice()
          if (patch.op==='replaceItem') items[itemIndex(items,s,patch.at)] = patch.value
          else if (patch.op==='insert') items.splice(itemIndex(items,s,patch.at,true),0,patch.value)
          else {
            if (!('from' in patch)) throw Error('Missing item source')
            const from=itemIndex(items,s,patch.from)
            const item=items[from]
            if (patch.op!=='copyItem') items.splice(from,1)
            if (patch.op!=='removeItem') items.splice(itemIndex(items,s,patch.at,true),0,item)
          }
          write(id,items); break
        }
        default: throw Error('Unsupported patch')
      }
    }
    for (const f of derived) if ('computed' in f.source) {
      values[f.id]=test(f.source.computed,key=>get(values,key) as Value|undefined)
      provenance[f.id]='derived'
    }
    return {values,provenance}
  }
  function resolve(scenario:StatePatch[]=[],local:StatePatch[]=[]) {
    const base={values:copy(defaults),provenance:Object.fromEntries(schema.fields.map(f=>[f.id,'default' as const]))}
    return apply(apply(base,scenario,'scenario'),local,'instance')
  }
  function diff(a:State,b:State):StateChange[] {
    for(const id of [...Object.keys(a),...Object.keys(b)]) shape(id)
    return schema.fields.flatMap(f=>{
      const s=shape(f.id)
      if(!valid(s,get(a,f.id))||!valid(s,get(b,f.id)))throw Error('Incompatible values · '+f.id)
      if(!capturable(f.id) && !('computed' in f.source))return []
      return fieldChanges('computed' in f.source?'derived':'state',f.id,get(a,f.id),get(b,f.id),s.itemKey)
    })
  }
  function capture(values:State,base=resolve().values,selection?:ReadonlySet<string>):StatePatch[] {
    const changed=new Set(diff(base,values).map(d=>d.field))
    return [...changed].filter(id=>capturable(id)&&(!selection||selection.has(id))).map(field=>
      Object.hasOwn(values,field)?{op:'set',field,value:copy(values[field])}:{op:'remove',field})
  }
  return {resolve,apply,capture,diff,shape,check,capturable}
}
