import {withDeclaredColors} from './selectionSources'
import {ALMA_MODULES_ROOT,type ThemeBuilderConfig,type ValidationIssue} from './domain'

export type SemanticField={id:string;type:string}
export type ThemeSchema=ReadonlyMap<string,readonly SemanticField[]>
const error=(theme:string,path:string,message:string):ValidationIssue=>({
  id:'theme-contract-parity/'+theme+'/'+path,severity:'error',path,
  message:'Theme Contract Parity · '+theme+' · '+message
})

/** Compare resolved identities. Sparse authoring records and mode values are intentionally excluded. */
export function validateThemeParity(themes:ThemeSchema,baseline="light"):ValidationIssue[]{
  const issues:ValidationIssue[]=[]
  const light=themes.get(baseline)
  if(!light)return [error('light','theme','Missing default Light implementation')]
  const schema=new Map(light.map(t=>[t.id,t.type]))
  for(const [theme,fields] of themes){
    const seen=new Set<string>()
    if(fields.length!==light.length)issues.push(error(theme,'theme',`Expected ${light.length} tokens, received ${fields.length}`))
    for(const {id,type} of fields){
      if(seen.has(id))issues.push(error(theme,id,'Duplicate semantic identifier'))
      seen.add(id)
      const expected=schema.get(id)
      if(!expected)issues.push(error(theme,id,'Token absent from Light'))
      else if(type!==expected)issues.push(error(theme,id,'Expected '+expected+', received '+type))
    }
    for(const id of schema.keys())if(!seen.has(id))issues.push(error(theme,id,'Missing inherited token'))
  }
  return issues
}

type Rows=readonly {id:string}[]
type Contract={
  theme:Rows;colorRoles:readonly {name:string}[];opacity:Rows;components:Rows;themeGeometry:Rows
  typography:Rows;backgroundEffects:Rows;effects?:{tokens:object}
}
export function semanticFields(document:Contract,config?:ThemeBuilderConfig,appearance?:string):SemanticField[]{
  const fields:SemanticField[]=[]
  function add(rows:Rows,type:string){for(const {id} of rows)fields.push({id,type})}
  // Optional module membership varies by appearance. Its role IDs belong to the shared module contract.
  // A sparse contribution on a newly declared channel belongs only to its
  // chosen appearance. Preserve parity for all previously authored fields.
  const optional=new Set(config&&appearance?withDeclaredColors(config,appearance,[]).map(row=>row.id):[])
  add(document.theme.filter(row=>!optional.has(row.id)&&!row.id.startsWith(ALMA_MODULES_ROOT+'/')),'color')
  add(document.opacity,'opacity')
  add(document.components,'dimension')
  add(document.themeGeometry,'dimension')
  add(document.backgroundEffects,'dimension')
  for(const id of Object.keys(document.effects?.tokens??{}))fields.push({id,type:'effect'})
  for(const role of document.colorRoles)fields.push({id:'colors/roles/'+role.name,type:'color'})
  for(const row of document.typography)for(const [suffix,type] of [
    ['font-family','fontFamily'],['font-size','fontSize'],['line-height','lineHeight'],
    ['font-weight','fontWeight'],['letter-spacing','letterSpacing']
  ])fields.push({id:row.id+'/'+suffix,type})
  return fields
}

export function validateThemeOverrides(config:ThemeBuilderConfig,aliases:Rows){
  const issues:ValidationIssue[]=[]
  const keys=new Set(aliases.map(row=>row.id))
  const modes=config.axes!.appearance
  if((!config.axes!.customThemes||modes.light)&&(modes.light?.colorMode!=='light'||modes.light.inherits))
    issues.push(error('light','theme','Light must be the default implementation'))
  for(const [name,mode] of Object.entries(modes)){
    if(mode.id!==name)issues.push(error(name,'theme','Inconsistent theme identity'))
    const local=new Set(withDeclaredColors(config,name,[]).map(row=>row.id))
    for(const [id,value] of Object.entries(mode.colorOverrides)){
      if(!keys.has(id)&&!local.has(id)||typeof value!=='string'||!value)
        issues.push(error(name,id,'Unknown or invalid color override'))
    }
  }
  return issues
}

export function requireParity(issues:ValidationIssue[]){
  if(issues.length)throw Error(issues.map(issue=>issue.message+' · '+issue.path).join('\n'))
}
