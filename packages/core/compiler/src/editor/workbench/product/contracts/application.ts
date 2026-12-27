import { accepts, compatible, componentApi, copy, get, isPublic, mergeLayer, validId, type Condition,
  type Context, type Definition, type Product, type Values } from './model'
import { checkRoutes, type Action, type RouterDefinition } from './navigation'
import { registeredScreens } from './identity'
import { motionLibrary } from '../../motion/patterns'
import { assertData, fieldDomain, stateContract, type StatePatch, type StateSchema, type StoreContracts } from './applicationState'
import { fieldChanges } from './stateDiff'
import {localeContext,type LocaleContext} from './localization'
import { operands } from './rules'

export interface AppBinding {
  screen: string
  property: string
  field: string
  direction: 'read' | 'write' | 'readWrite'
}
export interface AppAction {
  id: string
  screen: string
  event: string
  patches?: StatePatch[]
  navigation?: Action
  storeAction?: string
  locale?:string
}
export interface Application {
  id: string
  name: string
  router: RouterDefinition
  schema: StateSchema
  bindings: AppBinding[]
  actions: AppAction[]
  scenarios: Snapshot[]
  initialScenario?: string
}
export interface Snapshot {
  id: string
  name: string
  description?: string
  schemaVersion: number
  route?: string
  state?: StatePatch[]
  props?: Values
  context?: LocaleContext & { mode?: 'light' | 'dark'; density?: string }
  mock?: string
}
export interface Placement {
  app: string
  scenario?: string
  snapshot: Snapshot
  assertions?: { id: string; condition?: Condition; route?: string }[]
}
export function registerScreen(product:Product,id:string,screenId:string) {
  const d=get(product.definitions,id)
  if(!d||d.kitOwner||product.excluded?.includes(id))throw Error('Select a local ProductDS definition')
  const next={...product,definitions:{...product.definitions,[id]:{...d,screenId}}}
  registeredScreens(mergeLayer(next))
  return next
}
export function application(id:string,name:string,screens:Definition[]):Application {
  if(!screens.length||screens.some(d=>!d.screenId))throw Error('Select registered screens')
  return {id,name,router:{id,initial:screens[0].id,topology:'horizontal',transition:{strategy:'parallel'},
    routes:screens.map(d=>({id:d.id,name:d.name,view:d.id}))},
    schema:{version:1,fields:[]},bindings:[],actions:[],scenarios:[]}
}
export const emptySnapshot=(app:Application,id:string,name:string):Snapshot=>({id,name,schemaVersion:app.schema.version})

export function applicationContract(product:Product,ctx:Context,app:Application,stores:StoreContracts={}) {
  if(!validId(app.id)||!app.name.trim())throw Error('Invalid application identity')
  if(app.router.id!==app.id)throw Error('Invalid application router')
  const layer=mergeLayer(product)
  registeredScreens(layer)
  checkRoutes(app.router,undefined,motionLibrary(product))
  const routes=new Map(app.router.routes.map(route=>{
    const d=get(layer.definitions,route.view)
    if(!d?.screenId||product.excluded?.includes(d.id))throw Error('Missing registered screen · '+route.view)
    return [route.id,componentApi(d,ctx)]
  }))
  const schema=stateContract(app.schema,stores)
  const screens=new Map([...routes.values()].map(d=>[d.id,d]))
  const targets=new Set<string>()
  function property(d:Definition,id:string) {
    const f=get(d.facets,id)
    if(!f||!isPublic(f)||d.locks[id]||f.target&&d.locks[f.target])throw Error('Unavailable public property · '+id)
    return f
  }
  for(const b of app.bindings){
    const d=screens.get(b.screen),key=b.screen+'.'+b.property
    if(!d||targets.has(key)||!['read','write','readWrite'].includes(b.direction))throw Error('Invalid or competing binding · '+key)
    targets.add(key)
    const facet=property(d,b.property)
    const shape=schema.shape(b.field),domain=fieldDomain(shape)
    if(!domain||shape.nullable||shape.optional||b.direction!=='write'&&!compatible(domain,facet))throw Error('Incompatible property · '+key)
    if(b.direction!=='read'){
      const [part,prop]=facet.target?.split('.')??[]
      const owner=d.parts.find(row=>row.id===part)
      const members=owner&&get(ctx.catalog,owner.component)?.members
      if(!members?.models.includes(prop)||!members.events.includes('update:'+prop)||shape.readonly||!compatible(facet,domain))
        throw Error('Expected a compatible writable model · '+key)
    }
  }
  const actions=new Set<string>()
  for(const action of app.actions){
    const d=screens.get(action.screen)
    if(!validId(action.id)||actions.has(action.id)||actions.has(action.screen+'.'+action.event)||!d||!get(d.events,action.event))throw Error('Invalid action or public event')
    actions.add(action.id)
    actions.add(action.screen+'.'+action.event)
    if(action.navigation)checkRoutes({...app.router,bindings:[{part:'source',event:'click',action:action.navigation}]},undefined,motionLibrary(product))
    if(action.patches)schema.apply(schema.resolve(),action.patches,'runtime')
    if(action.locale&&action.locale!=='reset'){
      if(!product.localization)throw Error('Missing locale registry')
      localeContext(product.localization,{locale:action.locale})
    }
    if(!action.locale&&!action.storeAction&&!action.navigation&&!action.patches?.length)throw Error('Missing action implementation')
  }
  const scenarios=new Map(app.scenarios.map(s=>[s.id,s]))
  if(scenarios.size!==app.scenarios.length||app.initialScenario&&!scenarios.has(app.initialScenario))throw Error('Invalid scenario identity')
  function resolve(placement:Placement) {
    const {snapshot,scenario}=placement
    const ref=scenario??app.initialScenario
    const base=ref&&ref!=='default'?scenarios.get(ref):undefined
    if(placement.app!==app.id||ref&&ref!=='default'&&!base)throw Error('Incompatible scenario')
    const route=snapshot.route??base?.route??app.router.initial
    const screen=routes.get(route)
    if(!screen||app.router.routes.find(r=>r.id===route)?.available===false)throw Error('Unavailable scenario route')
    const props:Values={}
    for(const s of [base,snapshot]){
      if(!s)continue
      if(!validId(s.id)||!s.name.trim()||s.schemaVersion!==app.schema.version)throw Error('Incompatible snapshot revision or identity')
      if(s.mock!==undefined&&!validId(s.mock))throw Error('Invalid service scenario')
      if(s.context?.mode&&!['light','dark'].includes(s.context.mode)||s.context?.density&&!validId(s.context.density))throw Error('Invalid context value')
      if(s.context?.locale||s.context?.pseudo){
        if(!product.localization)throw Error('Missing locale registry')
        localeContext(product.localization,s.context)
      }
      if(s.context&&Object.keys(s.context).some(key=>!['mode','density','locale','pseudo'].includes(key)))throw Error('Invalid runtime context')
      assertData(copy(s))
      if((s.route??app.router.initial)!==route&&s!==snapshot)continue
      for(const [id,value] of Object.entries(s.props??{})){
        const f=property(screen,id)
        if(!accepts(f,value)||targets.has(screen.id+'.'+id)||/password|secret|credential|token/i.test(f.name)||
          screen.parts.some(p=>p.component==='passwordInput'&&f.target===p.id+'.modelValue'))throw Error('Invalid snapshot override · '+id)
        props[id]=value
      }
    }
    for(const a of placement.assertions??[]){
      if(!validId(a.id)||!a.condition&&!a.route||a.route&&!routes.has(a.route))throw Error('Invalid checkpoint')
      if(a.condition)schema.check(a.condition)
    }
    return {app:app.id,version:app.schema.version,route,screen:screen.id,props,
      state:schema.resolve(base?.state,snapshot.state),context:{...base?.context,...snapshot.context},mock:snapshot.mock??base?.mock}
  }
  for(const s of scenarios.values()){
    if(s.id==='default')throw Error('Reserved scenario ID')
    resolve({app:app.id,scenario:'default',snapshot:s})
  }
  function diff(a:ReturnType<typeof resolve>,b:ReturnType<typeof resolve>) {
    if(a.app!==app.id||b.app!==app.id||a.version!==app.schema.version||a.version!==b.version)throw Error('Incompatible snapshots')
    return [...schema.diff(a.state.values,b.state.values),...fieldChanges('navigation','route',a.route,b.route),
      ...fieldChanges('context','context',a.context,b.context),...fieldChanges('configuration','props',a.props,b.props),
      ...fieldChanges('provider','mock',a.mock,b.mock)]
  }
  return {schema,screens,routes,resolve,diff}
}
export type AppContract = ReturnType<typeof applicationContract>
export type InitialApp = ReturnType<AppContract['resolve']>

export function applicationDependencies(app:Application,graph:Record<string,string[]>) {
  const root='app/'+app.id
  graph[root]=app.router.routes.map(route=>route.view)
  for(const f of app.schema.fields){
    const key=root+'/field/'+f.id
    graph[key]=('computed' in f.source?operands(f.source.computed).map(([id])=>root+'/field/'+id):[])
    if(f.parent)graph[key].push(root+'/field/'+f.parent)
  }
  for(const b of app.bindings)graph[root+'/binding/'+b.screen+'/'+b.property]=[b.screen,root+'/field/'+b.field]
  for(const f of app.schema.fields)if('store' in f.source)graph[root+'/field/'+f.id].push('store/'+f.source.store+'/'+f.source.member)
  for(const a of app.actions)graph[root+'/action/'+a.id]=[a.screen,...(a.patches??[]).map(p=>root+'/field/'+p.field)]
}
export function productionApplication(app:Application) {
  const {scenarios,initialScenario,...production}=copy(app)
  return production
}
