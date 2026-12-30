import {extendedRoleTokenPath,type ThemeBuilderConfig} from './domain'
import {appearanceOwner,authoredTheme,themeChoices,requiredBindings} from './themeLifecycle'
import {generateTokenDocument} from './tokenIo'
import type {AppearanceMode} from './themeAxes'
import {semanticFields} from './themeParity'

type Scope={config:ThemeBuilderConfig;consumers?:unknown}
type Replacement=Record<string,string|null>
type Use={key:string;label:string;source:string;optional:boolean;choices:string[]}
const entries=(config:ThemeBuilderConfig)=>Object.values(config.axes!.appearance)
const clone=<T>(value:T):T=>JSON.parse(JSON.stringify(value))

/** Resolve the same public paths against each potential destination, never by display name. */
function compatible(config:ThemeBuilderConfig,source:AppearanceMode,target:AppearanceMode){
 if(source.colorMode!==target.colorMode)return false
 const axes=config.axes!
 const from=authoredTheme(axes,source.id)
 const to=authoredTheme(axes,target.id)
 if(to&&requiredBindings(to,target).length)return false
 if(!from&&to)return false
 if(from&&to){
  const paths=new Set(to.roles.flatMap(role=>role.channels.map(key=>extendedRoleTokenPath(role,key))))
  if(from.roles.some(role=>role.channels.some(key=>!paths.has(extendedRoleTokenPath(role,key)))))return false
 }
 try{
  const document=(appearance:string)=>generateTokenDocument({...config,axes:{...axes,selection:{...axes.selection,appearance}}})
  const next=document(target.id)
  if(next.issues.some(issue=>issue.severity==='error'))return false
  const fields=new Map(semanticFields(next).map(field=>[field.id,field.type]))
  return semanticFields(document(source.id)).every(field=>fields.get(field.id)===field.type)
 }catch{return false}
}

export function reviewThemeDeletion(scope:Scope,id:string){
 const {config,consumers}=scope
 const axes=config.axes!
 const modes=entries(config).filter(mode=>appearanceOwner(mode).id===id)
 if(!modes.length||config.themes.revision?.version!==53)throw Error('Choose an editable local theme')
 const removed=new Set(modes.map(mode=>mode.id))
 const blockers=new Set<string>()
 const uses:Use[]=[]
 const remaining=entries(config).filter(mode=>!removed.has(mode.id))
 const candidates=new Map<string,string[]>()
 function use(key:string,label:string,source:string,optional:boolean){
  if(!removed.has(source))return
  if(!candidates.has(source))candidates.set(source,remaining.filter(row=>!row.inherits||!removed.has(row.inherits))
   .filter(row=>compatible(config,axes.appearance[source],row)).map(row=>row.id))
  uses.push({key,label,source,optional,choices:candidates.get(source)!})
 }
 const detached=config.components.consumerScope==='disconnected'&&!config.products.length
 use('selection','Active build selection',axes.selection.appearance,detached)
 for(const preset of axes.presets)use('preset/'+preset.id,'Configuration · '+preset.label,preset.selection.appearance,true)
 for(const mode of remaining)if(mode.inherits&&removed.has(mode.inherits))blockers.add(mode.label+' inherits '+mode.inherits)
 for(const mode of modes){
  if(config.components.recipeOverrides?.appearances?.[mode.id])blockers.add('Recipe overrides · '+mode.label)
  if(config.themes.revision.appearanceBindings?.[mode.id])blockers.add('Local bindings · '+mode.label)
 }
 for(const def of config.themes.default?.scopes?.definitions??[])
  if(def.appearanceId&&removed.has(def.appearanceId))blockers.add('Review extension · '+def.name)
 const schema=authoredTheme(axes,modes[0].id)
 const paths=new Set(schema?.roles.flatMap(role=>role.channels.map(key=>extendedRoleTokenPath(role,key)))??[])
 // Consumer records can contain disabled assignments. Unrecognized or dynamic
 // identities cannot safely be rewritten by a working-Core transaction.
 function inspect(value:unknown,at:string,key=''){
  if(typeof value==='string'){
   if(paths.has(value.replaceAll('.','/'))||(/^(?:themeId|appearanceId|appearance|theme|defaultAppearance|defaultTheme)$/.test(key)&&
    (value===id||removed.has(value)||value.includes('${'))))blockers.add(at)
  }else if(value&&typeof value==='object'){
   for(const [name,child] of Object.entries(value)){
    if(paths.has(name.replaceAll('.','/'))||removed.has(name)&&at.endsWith('.appearances'))blockers.add(at+'.'+name)
    inspect(child,at+'.'+name,name)
   }
  }
 }
 inspect(consumers,'Workspace')
 inspect(config.products,'Products')
 inspect(config.components,'Components')
 inspect(config.composition,'Composition')
 inspect(config.settings?.interaction,'Targets')
 inspect(config.themes.default?.scopes,'Extensions')
 return {id,label:appearanceOwner(modes[0]).label,modes:modes.map(mode=>({id:mode.id,label:mode.label,
  bindings:Object.keys(mode.colorOverrides).length,sections:mode.sections})),roles:schema?.roles.length??config.themes.extended.roles.length,
  uses,blockers:[...blockers],baseline:JSON.stringify(scope)}
}

export function prepareThemeDeletion(scope:Scope,review:ReturnType<typeof reviewThemeDeletion>,replacements:Replacement){
 if(JSON.stringify(scope)!==review.baseline)throw Error('Project changed. Review dependencies again.')
 const plan=reviewThemeDeletion(scope,review.id)
 if(plan.blockers.length)throw Error('Resolve dependencies first · '+plan.blockers.join(', '))
 const next=clone(scope.config)
 const axes=next.axes!
 if(Object.keys(replacements).some(key=>!plan.uses.some(use=>use.key===key)))throw Error('Unexpected replacement')
 for(const use of plan.uses){
  const target=replacements[use.key]
  if(target===null?!use.optional:!use.choices.includes(target))throw Error('Choose a compatible replacement for '+use.label)
  if(use.key==='selection')axes.selection.appearance=target??''
  else{
   const key=use.key.slice('preset/'.length)
   if(target)axes.presets.find(item=>item.id===key)!.selection.appearance=target
   else axes.presets=axes.presets.filter(item=>item.id!==key)
  }
 }
 axes.appearanceTemplates=themeChoices(axes)
 axes.customThemes??={}
 for(const mode of plan.modes)delete axes.appearance[mode.id]
 delete axes.customThemes[plan.id]
 return next
}
