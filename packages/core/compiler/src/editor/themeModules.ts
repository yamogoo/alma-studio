export {effectiveModules} from './domain'
import {effectiveModules,visualModules,visualModuleRoles,type VisualModule,almaCodeRoleSchema,type ThemeBuilderConfig,type ThemeMode,type ThemeModules} from './domain'
import {domains,emptyScopes,type Domain,type ThemeRegistry,type ThemeScopes} from './themeScopes'

export type ThemeModuleId=Exclude<keyof ThemeModules,'version'>
// A module owns a subset of one domain. Scope definitions may include other owners.
const visualContract=(id:VisualModule)=>({domain:'ui',roles:visualModuleRoles(id),roots:{light:'light',dark:'dark'}} as const)
export const moduleContracts={
  ...Object.fromEntries(visualModules.map(id=>[id,visualContract(id)])) as Record<VisualModule,ReturnType<typeof visualContract>>,
  code:{domain:'syntax',roles:almaCodeRoleSchema,roots:{light:'day',dark:'night'}},
} as const satisfies Record<ThemeModuleId,{domain:Domain;roles:readonly {id:string}[];roots:Record<ThemeMode,string>}>

export type AppearanceSection='appearance'|'modules'|'extensions'
export interface ModuleAssignment {
  enabled?:boolean
  removed?:string[]
  overrides?:Record<string,string>
}
export const appearanceSections:readonly AppearanceSection[]=['appearance','modules','extensions']
export const themeModuleIds=Object.keys(moduleContracts) as ThemeModuleId[]

export function moduleDependents(config:ThemeBuilderConfig,id:string,key:ThemeModuleId){
  const roles=new Set<string>(moduleContracts[key].roles.map(role=>role.id))
  return (config.themes.default?.scopes?.definitions??[])
    .filter(def=>(!def.appearanceId||def.appearanceId===id)&&Object.keys(def.values).some(role=>roles.has(role)))
}
export function assignModule(config:ThemeBuilderConfig,id:string,key:ThemeModuleId,patch:ModuleAssignment|null){
  const appearance=config.axes?.appearance[id]
  if(!appearance||!(appearance.sections??appearanceSections).includes('modules'))throw Error('Unavailable module scope '+id)
  if(patch===null){
    const uses=moduleDependents(config,id,key)
    if(uses.length)throw Error('Module in use by '+uses.map(row=>row.name).join(', '))
  }
  const modules=appearance.modules??={}
  modules[key]=patch===null?null:{...modules[key],...patch}
}

export function moduleThemes(scopes:ThemeScopes,module:ThemeModuleId){
  return scopes.definitions.filter(def=>def.domain===moduleContracts[module].domain)
}

export function modulePreview(registry:ThemeRegistry,scopes:ThemeScopes,module:ThemeModuleId,mode:ThemeMode,selected?:string){
  const {domain,roots}=moduleContracts[module]
  const id=selected??scopes.rootThemes[domain]??roots[mode]
  const context=registry.resolve(registry.root,'Preview',{
    ui:{mode:'local',themeId:mode},
    [domain]:{mode:'local',themeId:id},
  })
  const theme=registry.lookup(domain,context[domain].id)
  return {context,theme,values:registry.values(theme)}
}

/** A nested definition is a single branch of the domain, unlike its two-mode root. */
export function moduleBranch(registry:ThemeRegistry,module:ThemeModuleId,id:string){
  const {domain,roots}=moduleContracts[module]
  const theme=registry.lookup(domain,id)
  const parent=registry.lookup(domain,theme.extends??domains[domain].defaultId)
  const mode:ThemeMode=registry.lineage(theme)[0].id===roots.dark?'dark':'light'
  return {theme,mode,parent,inherited:registry.values(parent),values:registry.values(theme)}
}

export function moduleOverrides(config:ThemeBuilderConfig,module:ThemeModuleId,themeId?:string,appearanceId?:string){
  const contract=moduleContracts[module]
  const appearance=appearanceId===undefined?undefined:config.axes?.appearance[appearanceId]
  if(appearanceId!==undefined&&!appearance)throw Error('Unknown appearance '+appearanceId)
  const entry=appearance?effectiveModules(config,appearance.id)[module]:config.themes.modules[module]
  if(!entry)throw Error('Unconfigured theme module '+module)
  const root=entry
  const nested=themeId===undefined?undefined:config.themes.default?.scopes?.definitions.find(d=>d.id===themeId&&d.domain===contract.domain&&(!d.appearanceId||d.appearanceId===appearanceId))
  if(themeId!==undefined&&!nested)throw Error('Unknown or incompatible module scope '+themeId)
  const owned=new Set<string>(contract.roles.map(role=>role.id))
  if(appearance&&!nested){
    const local=()=>appearance.modules?.[module]?.overrides
    const read=(id:string,mode:ThemeMode)=>mode===appearance.colorMode?local()?.[id]:undefined
    function write(id:string,mode:ThemeMode,ref:string){
      if(!owned.has(id)||!ref||mode!==appearance!.colorMode)throw Error('Invalid module override '+id)
      assignModule(config,appearance!.id,module,{overrides:{...local(),[id]:ref}})
    }
    function reset(role?:string,mode?:ThemeMode){
      const values=local()
      if(!values||mode&&mode!==appearance!.colorMode)return
      for(const id of owned)if(!role||id===role)delete values[id]
    }
    const count=(role?:string)=>Object.keys(local()??{}).filter(id=>!role||id===role).length
    return {read,write,reset,count}
  }
  function read(id:string,mode:ThemeMode){
    return nested?nested.values[id]:root.overrides?.[id]?.[mode]
  }
  function write(id:string,mode:ThemeMode,reference:string){
    if(!owned.has(id)||!reference)throw Error('Invalid module override '+id)
    if(nested)nested.values[id]=reference
    else ((root.overrides??={})[id]??={})[mode]=reference
  }
  function reset(role?:string,mode?:ThemeMode){
    for(const id of owned){
      if(role!==undefined&&role!==id)continue
      if(nested){
        delete nested.values[id]
        continue
      }
      const entry=root.overrides?.[id]
      if(!entry)continue
      if(mode)delete entry[mode]
      if(!mode||!Object.keys(entry).length)delete root.overrides![id]
    }
    if(!nested&&root.overrides&&!Object.keys(root.overrides).length)delete root.overrides
  }
  function count(role?:string){
    let total=0
    for(const id of owned){
      if(role!==undefined&&role!==id)continue
      total+=nested?Number(Object.hasOwn(nested.values,id)):Object.keys(root.overrides?.[id]??{}).length
    }
    return total
  }
  return {read,write,reset,count}
}


/** Leave legacy scopes shared. Only explicitly owned extensions are private. */
export function appearanceScopes(config:ThemeBuilderConfig,id:string,source=config.themes.default?.scopes??emptyScopes()):ThemeScopes{
  const owner=config.axes?.appearance[id]
  if(owner?.sections&&!owner.sections.includes('extensions'))return emptyScopes()
  const local=owner?.localSections?.includes('extensions')
  const definitions=source.definitions.filter(def=>def.appearanceId===id||!local&&!def.appearanceId)
  if(local)return {...emptyScopes(),definitions}
  if(definitions.length===source.definitions.length)return source
  const hidden=new Set(source.definitions.filter(def=>def.appearanceId&&def.appearanceId!==id).map(def=>def.id))
  const rootThemes=Object.fromEntries(Object.entries(source.rootThemes).filter(([,target])=>!hidden.has(target)))
  const instances=Object.fromEntries(Object.entries(source.instances).map(([instance,assignments])=>[
    instance,Object.fromEntries(Object.entries(assignments).map(([component,bindings])=>[
      component,Object.fromEntries(Object.entries(bindings).filter(([,binding])=>binding.mode!=='local'||!hidden.has(binding.themeId)))
    ]))
  ]))
  return {definitions,rootThemes,instances}
}

export function appearanceConfig(config:ThemeBuilderConfig,id:string){
  const modules=effectiveModules(config,id)
  const scopes=appearanceScopes(config,id)
  return {...config,themes:{...config.themes,modules,default:{...config.themes.default,scopes}}}
}


export function assignedThemeModules(config:ThemeBuilderConfig,id:string){
 const mode=config.axes?.appearance[id]
 if(!mode||mode.sections&&!mode.sections.includes('modules'))return []
 return themeModuleIds.filter(key=>{
   const assignment=mode.modules?.[key]
   return assignment===undefined?!mode.localSections?.includes('modules')&&!!config.themes.modules[key]:assignment!==null
 })
}
