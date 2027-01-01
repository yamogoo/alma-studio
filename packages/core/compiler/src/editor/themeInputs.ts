import {editAuthored} from './dtcg/authored'
import {buttonPaints} from './channelPaint'
import {readRegistry} from './dtcg/registry'
import {lowerCompositions} from './dtcg/themeKeys'
import type {ClassicTheme,ThemeScope} from '@alma-tokens/core-tokens/theme'
import {colorPrimitiveName} from '@alma-tokens/colors'
import {assertCurrentCore} from '@alma-tokens/tokens/recipe-facets'
import {assertSafeEditableConfig} from './importSafety'
import type {ThemeBuilderConfig} from './domain'
import {validationPattern,feedbackStatuses,fieldChannel,validatePattern,type FieldPart} from './validationPattern'
import {paint} from './themeSteps'

function keys(value:unknown,path:string,allowed:string[]){
 if(value===undefined)return
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error(path+' expects an object')
 for(const key of Object.keys(value))if(!allowed.includes(key))throw Error('Unsupported '+path+'.'+key)
}
const scopeKeys=['meta','statePattern','archetype','tokens']
function checkScope(scope:ThemeScope){
 keys(scope.archetype,'archetype',['control','input','item','card'])
 keys(scope.meta,'meta',['color'])
 keys(scope.meta?.color,'meta.color',['ref','roles','patterns'])
 keys(scope.meta?.color?.patterns,'meta.color.patterns',['validation'])
}

/** Lower only build inputs. Keep the saved project and its inherited values separate. */
export function themeInputs(parent:ThemeBuilderConfig){
 const source=parent.themeDefinition
 if(source===undefined)return parent
 assertCurrentCore(parent)
 assertSafeEditableConfig(source)
 keys(source,'defineTheme',[...scopeKeys,'calculations','name','modes','prefix','preset','recipes'])
 keys(source.modes,'modes',['light','dark'])
 keys(source.recipes,'recipes',['input','button'])
 if(source.recipes?.button!==undefined&&!Array.isArray(source.recipes.button))throw Error('Expected recipes.button array')
 if(source.preset!==undefined&&source.preset!=='alma-default')throw Error('Unknown Classic preset '+source.preset)
 checkScope(source)
 const config={...parent,colors:JSON.parse(JSON.stringify(parent.colors)) as typeof parent.colors,
  themes:JSON.parse(JSON.stringify(parent.themes)) as typeof parent.themes}
 if(source.calculations!==undefined){
  if(!source.calculations||typeof source.calculations!=='object'||Array.isArray(source.calculations))throw Error('Expected calculation map')
  for(const [path,row] of Object.entries(source.calculations)){
   keys(row,'calculations.'+path,['id','kind','value'])
   config.authoredTokens=editAuthored(config.authoredTokens??{},path,{id:row.id,semanticType:row.kind,layer:'primitive'},row.value)
  }
 }
 if(source.recipes?.button?.length){
   const overrides=structuredClone(parent.components.recipeOverrides??{version:1 as const,appearances:{}})
   config.components={...parent.components,recipeOverrides:overrides}
   for(const row of source.recipes.button){
     keys(row,'recipes.button',['appearance','when','channel','layers'])
     if(!Object.hasOwn(config.axes?.appearance??{},row.appearance))throw Error('Unknown Button appearance '+row.appearance)
     const entries=overrides.appearances[row.appearance]??={}
     entries.Button=buttonPaints(parent,row.appearance)
   }
 }
 const colors=config.colors
 const names=new Map(colors.sources.map(s=>[colorPrimitiveName(s.name),s]))
 function references(scope:ThemeScope){
  for(const [name,hex] of Object.entries(scope.meta?.color?.ref??{})){
   if(!/^[a-z][a-z0-9-]*$/.test(name)||colorPrimitiveName(name)!==name||!/^#[\da-f]{6}$/i.test(hex))
    throw Error('Invalid meta.color.ref.'+name+' expected a palette key and six-digit hex')
   const existing=names.get(name)
   if(existing)existing.hex=hex
   else{
    const entry={id:'ref-'+name,name,hex,role:'none'}
    names.set(name,entry)
    colors.sources.push(entry)
   }
  }
 }
 references(source)
 function roles(scope:ThemeScope,target:Pick<typeof colors,'roles'>){
  for(const [role,value] of Object.entries(scope.meta?.color?.roles??{})){
   keys(value,'roles.'+role,['baseColor'])
   const ref=value.baseColor
   if(!ref.startsWith('ref.')||!names.has(ref.slice(4)))throw Error('meta.color.roles.'+role+'.baseColor missing '+ref+'. Declare meta.color.ref first.')
   ;(target.roles??={})[role]=ref.slice(4)
  }
 }
 roles(source,colors)
 for(const mode of ['light','dark'] as const){
  const local=source.modes?.[mode]
  if(local){
   keys(local,'modes.'+mode,scopeKeys)
   checkScope(local)
   if(local.meta?.color?.ref)throw Error('Declare shared meta.color.ref and select a role source in modes.'+mode)
   if(local.meta?.color?.roles)roles(local,colors[mode]??={})
  }
  for(const scope of [source,local]){
   const changes=scope?.meta?.color?.patterns?.validation
   if(!changes)continue
   const validation=validationPattern(config)
   for(const [status,channels] of Object.entries(changes)){
    const group=validation[status as keyof typeof validation]
    for(const [channel,cells] of Object.entries(channels)){
     const row=group?.[channel as keyof typeof group]
     for(const [state,ref] of Object.entries(cells)){
      const cell=row?.[state as keyof typeof row]
      if(!cell)throw Error('Unsupported meta.color.patterns.validation.'+[status,channel,state].join('.'))
      cell[mode]=paint(ref)
     }
    }
   }
  }
 }
 const recipe=source.recipes?.input
 if(recipe){
  keys(recipe,'recipes.input',['intents','assignments'])
  const input=config.themes.revision!.input??={}
  if(recipe.intents)input.intents={...input.intents,...recipe.intents}
  for(const [intent,pairs] of Object.entries(recipe.assignments??{})){
   const treatments=(input.assignments??={})[intent]??={}
   for(const [treatment,map] of Object.entries(pairs)){
    const groups=treatments[treatment]??={}
    keys(map,'assignments.'+intent+'.'+treatment,[...feedbackStatuses])
    for(const status of feedbackStatuses){
     const group=map[status]
     if(!group)continue
     const parts=groups[status]??={}
     if(typeof group==='string'){
      if(group!=='shared'&&group!=='off')throw Error('Invalid Input group '+status)
      for(const key of Object.keys(fieldChannel) as FieldPart[])parts[key]={source:group}
     }else Object.assign(parts,structuredClone(group))
    }
   }
  }
  validatePattern(config)
 }
 // Later compilation stages still need state rules and public overrides.
 const {meta,recipes,modes,calculations,...rest}=source
 const scoped:ClassicTheme['modes']={}
 for(const mode of ['light','dark'] as const)if(modes?.[mode]){
  const {meta,...fields}=modes[mode]
  scoped[mode]=fields
 }
 lowerCompositions(config,()=>readRegistry({...config,themeDefinition:undefined},'oklch',{includeRecipes:false}))
 config.themeDefinition={...rest,modes:scoped}
 return config
}
