import type {ThemeBuilderConfig} from './domain'
import {propertyKind} from '@alma-tokens/tokens/recipe-token-kinds'
import {archetypeColorPath} from './keyColorReference'
import {readRegistry} from './dtcg/registry'
import {dependencyIndex} from './dtcg/tokenClosure'
import {recipeDependencyIds} from './dtcg/recipes'
import {authoredParts} from './themeFacets'
import {removeElement,customRoot} from './themeDefinitions'
import {treeRoot,validateDirectory,type ThemeDirectory} from './themeTree'

export interface RemovalScope {
 config:ThemeBuilderConfig
 directory:ThemeDirectory
 id:string
 consumers?:unknown
 replace?:Record<string,string>
}
const ownerPath=(id:string)=>id.startsWith(customRoot)?id:'theme/default/'+id

/** Review on a detached snapshot. Do not retain a registry in the editor. */
export function reviewThemeRemoval({config,directory,id,consumers,replace={}}:RemovalScope){
 if(config.themes.revision?.version!==51||id===treeRoot)throw Error('Choose an editable tree entry')
 validateDirectory(directory)
 const groups=new Map(directory.map(g=>[g.id,g]))
 if(!directory.some(g=>g.tokens.includes(id)))throw Error('Unknown entry '+id)
 const remove=new Set([id])
 for(const key of remove)for(const child of groups.get(key)?.tokens??[])remove.add(child)
 const owners=[...remove].filter(key=>!groups.has(key))
 const roots=owners.map(ownerPath)
 const names=directory.filter(g=>remove.has(g.id)).map(g=>g.label)
 const conflicts=new Set<string>()
 const paths=new Set<string>()
 const inside=(path:string)=>roots.some(root=>path.startsWith(root+'/'))
 const next=structuredClone(config)
 const extended=next.themes.extended
 const organization=extended.organization??={version:1,sections:[]}
 organization.archetypes=directory.filter(g=>!remove.has(g.id)).map(g=>({...g,tokens:g.tokens.filter(item=>!remove.has(item))}))
 const references=new Set<string>()
 const changes:string[]=[]
 const report=()=>({candidate:undefined as ThemeBuilderConfig|undefined,names,owners,count:paths.size,conflicts:[...conflicts],changes,references:[...references]})
 if(roots.length){
  const replacing=Object.keys(replace).length>0
  const samples=new Map<string,string[]>()
  const before=readRegistry(config,'oklch',replacing?{onMaterial(appearance,material,mode){
    for(const path of new Set([...Object.keys(replace),...Object.values(replace)])){
      try{
        const {r,g,b,a}=material.resolve(path,mode)
        const value=[r,g,b,a].map(c=>Math.round(c*255).toString(16).padStart(2,'0')).join('')
        const list=samples.get(path)??[]
        list.push(appearance+' #'+value)
        samples.set(path,list)
      }catch{ /* The typed inventory below rejects non-color and absent targets. */ }
    }
  }}:{})
  const colors=new Set(before.tokens.filter(t=>t.type==='color').map(t=>t.metadata.id))
  for(const [from,to] of Object.entries(replace)){
    if(!inside(from)||inside(to)||!colors.has(from)||!colors.has(to)||!archetypeColorPath(to)||!samples.has(to))
      conflicts.add('Invalid color replacement '+from+' → '+to)
  }
  if(conflicts.size)return report()
  function replaceColor(ref:string,at:string){
    if(!inside(ref))return ref
    references.add(ref)
    if(!Object.hasOwn(replace,ref))return ref
    const to=replace[ref]
    changes.push(at+' · '+ref+' ('+samples.get(ref)?.join(', ')+') → '+to+' ('+samples.get(to)?.join(', ')+')')
    return to
  }
  const relationships=next.themes.revision!.relative??{}
  for(const [path,modes] of Object.entries(relationships)){
    if(inside(path))continue
    for(const [mode,binding] of Object.entries(modes))
      if(binding?.mode==='manual')binding.ref=replaceColor(binding.ref,path+' · '+mode)
  }
  function colorsOf(values:Partial<Record<'light'|'dark',string>>,at:string,locked=false){
    for(const mode of ['light','dark'] as const){
      const ref=values[mode]
      if(!ref||!inside(ref))continue
      if(locked)conflicts.add('Locked state '+at+' · '+mode+' → '+ref)
      else values[mode]=replaceColor(ref,at+' · '+mode)
    }
  }
  for(const [key,facet] of Object.entries(extended.facets??{})){
    if(roots.includes(key))continue
    for(const [part,rows] of Object.entries(facet.states?.rows??{}))
      for(const [state,row] of Object.entries(rows))
        for(const [base,values] of Object.entries(row?.values??{}))colorsOf(values,part+' · '+state+' · '+base,row?.locked)
    for(const [pair,entry] of Object.entries(facet.matrix?.pairs??{}))
      for(const [base,values] of Object.entries(entry.copy??{}))colorsOf(values,base+' · '+pair)
  }
  // Only rewrite explicitly editable component rules. ProductDS and adapter
  // bindings remain dependencies until migrated in their own scope.
  for(const [appearance,entries] of Object.entries(next.components.recipeOverrides?.appearances??{})){
    for(const [component,rules] of Object.entries(entries)){
      if(component.includes('.'))continue
      for(const [index,rule] of rules.entries())for(const [part,styles] of Object.entries(rule.set)){
        for(const [property,value] of Object.entries(styles)){
          if(propertyKind(property)!=='color'||!value||typeof value!=='object'||!('token' in value)||!inside(value.token))continue
          const at=appearance+' · '+component+'['+index+'].'+part+'.'+property
          if(rule.locked)conflicts.add('Locked recipe '+at+' → '+value.token)
          else styles[property]={...value,token:replaceColor(value.token,at)}
        }
      }
    }
  }
  for(const path of Object.keys(replace))if(!references.has(path))conflicts.add('No editable references to '+path)
  if(conflicts.size)return report()
  let registry=before
  if(replacing){
    try{registry=readRegistry(next)}catch(e){conflicts.add((e as Error).message);return report()}
  }
  const index=dependencyIndex(registry.tokens)
  for(const token of registry.tokens)if(inside(token.metadata.id))paths.add(token.metadata.id)
  for(const path of paths){
    for(const user of index.reverse.get(path)??[])if(!paths.has(user))conflicts.add(user+' → '+path)
  }
  for(const recipe of registry.componentRecipes??[]){
   const dependencies=recipeDependencyIds({...registry,componentRecipes:[recipe]},{prefix:'alma'},registry.tokens)
   for(const path of dependencies)if(paths.has(path))conflicts.add(recipe.id+' → '+path)
  }
  function inspect(value:unknown,at:string){
    if(typeof value==='string'){
      if(inside(value.replaceAll('.','/')))conflicts.add(at+' → '+value)
    }else if(value&&typeof value==='object'){
      for(const [key,child] of Object.entries(value)){
        if(inside(key.replaceAll('.','/')))conflicts.add(at+' → '+key)
        else inspect(child,at+'.'+key)
      }
    }
  }
  inspect(consumers,'ProductDS')
  for(const [path,modes] of Object.entries(relationships)){
   if(inside(path))delete relationships[path]
   else inspect(modes,path)
  }
  for(const [owner,schema] of Object.entries(extended.facets??{})){
    if(schema.parent&&remove.has(schema.parent)&&!remove.has(owner))conflicts.add(owner+' → '+schema.parent)
    if(!remove.has(owner.replace(/^theme\/default\//,'')))inspect(schema,owner)
  }
  inspect(next.components.recipeOverrides,'Recipes')
  inspect(next.settings?.interaction?.targets,'Targets')
  inspect(next.products,'Products')
 }
 if(!conflicts.size){
   try{
    let candidate=next
    for(const root of roots){
      if(root.startsWith(customRoot)){
        for(const element of authoredParts(candidate,root)??[])candidate=removeElement(candidate,element,consumers)
      }else{
        const org=candidate.themes.extended.organization!
        ;(org.excluded??=[]).push(root)
        const theme=candidate.themes
        for(const area of [theme.extended.tables,theme.stateOverrides,theme.transparency.overrides]){
          if(area)for(const path of Object.keys(area))if(path===root||path.startsWith(root+'/'))delete area[path]
        }
        if(theme.default?.bindings)theme.default.bindings=theme.default.bindings.filter(t=>!t.id.startsWith(root+'/'))
        if(theme.componentOverrides)theme.componentOverrides=theme.componentOverrides.filter(t=>!t.id.startsWith(root+'/'))
      }
      if(candidate.themes.extended.facets)delete candidate.themes.extended.facets[root]
    }
    if(roots.length){
      const after=readRegistry(candidate)
      for(const problem of after.diagnostics)if(problem.severity==='error')conflicts.add(problem.id+' · '+problem.message)
      const surviving=new Set(after.tokens.map(t=>t.metadata.id))
      for(const path of paths)if(surviving.has(path))conflicts.add('Still generated '+path)
    }
    if(!conflicts.size)return {...report(),candidate}
   }catch(error){conflicts.add((error as Error).message)}
 }
 return report()
}

/** Restore one preset identity. Existing authored decisions on surviving tokens stay in place. */
export function reviewThemeRestore({config,directory,id}:RemovalScope){
 const root=ownerPath(id)
 const candidate=structuredClone(config)
 const ext=candidate.themes.extended
 const org=ext.organization
 const conflicts:string[]=[]
 const paths:string[]=[]
 validateDirectory(directory)
 if(config.themes.revision?.version!==51||!org?.excluded?.includes(root))throw Error('Missing preset exclusion '+root)
 if(directory.some(g=>g.tokens.includes(id))||ext.facets?.[root])conflicts.push('Occupied archetype ID '+id)
 const label=id.split('/').at(-1)!.toLowerCase()
 if(directory[0].tokens.some(key=>(directory.find(g=>g.id===key)?.label??ext.facets?.[ownerPath(key)]?.label)?.replaceAll(' ','').toLowerCase()===label))
   conflicts.push('Name collision at '+id)
 org.excluded=org.excluded.filter(key=>key!==root)
 if(!org.excluded.length)delete org.excluded
 org.archetypes=structuredClone(directory)
 org.archetypes[0].tokens.push(id)
 if(!conflicts.length)try{
   const registry=readRegistry(candidate)
   for(const issue of registry.diagnostics)if(issue.severity==='error')conflicts.push(issue.id+' · '+issue.message)
   for(const token of registry.tokens)if(token.metadata.id.startsWith(root+'/'))paths.push(token.metadata.id)
   if(!paths.length)conflicts.push('Missing preset definition '+id)
 }catch(e){conflicts.push((e as Error).message)}
 return {paths,conflicts,candidate:conflicts.length?undefined:candidate}
}
