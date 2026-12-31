import type {ThemeBuilderConfig} from './domain'
import {propertyKind} from '@alma-tokens/tokens/recipe-token-kinds'
import {archetypeColorPath} from './keyColorReference'
import {readRegistry} from './dtcg/registry'
import {dependencyIndex} from './dtcg/tokenClosure'
import {recipeDependencyIds} from './dtcg/recipes'
import {initialContext,ownsFacetPath,assertMatrix,authoredParts,contextOf,contextPath,geometryRoot,geometryContext,ownerMatrix,type VariantAxis} from './themeFacets'
import {checkConsumers,transferChannelReferences} from './namedChannels'
import {visualId,visualOrder} from './visualStates'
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
 if(config.themes.revision?.version!==53||id===treeRoot)throw Error('Choose an editable tree entry')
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
 const inside=(path:string)=>roots.some(root=>ownsFacetPath(config,root,path))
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
  for(const [id,mode] of Object.entries(next.axes?.appearance??{})){
    const patch=next.themes.revision?.appearanceBindings?.[id]
    for(const [path,binding] of Object.entries(patch??{})){
      if(inside(path))delete patch![path]
      else binding.colorRef=replaceColor(binding.colorRef,path+' · '+id)
    }
    for(const path of Object.keys(mode.opacityOverrides??{}))if(inside(path))delete mode.opacityOverrides![path]
    for(const [path,value] of Object.entries(mode.colorOverrides)){
      if(inside(path))delete mode.colorOverrides[path]
      else mode.colorOverrides[path]=replaceColor(value,path+' · '+id)
    }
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
        for(const bindings of [row?.values,row?.copy])
          for(const [base,values] of Object.entries(bindings??{}))colorsOf(values,part+' · '+state+' · '+base,row?.locked)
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
  try{checkConsumers([...paths],consumers,before.tokens)}
  catch(e){conflicts.add('ProductDS · '+String(e))}
  for(const [path,modes] of Object.entries(relationships)){
   if(inside(path))delete relationships[path]
   else inspect(modes,path)
  }
  for(const [owner,schema] of Object.entries(extended.facets??{})){
    if(schema.parent&&roots.includes(schema.parent)&&!remove.has(owner))conflicts.add(owner+' → '+schema.parent)
    if(!remove.has(owner.replace(/^theme\/default\//,''))){
      // Only state bindings and pair snapshots can refer to token paths.
      // Facet labels remain text even when they spell a removed public ID.
      inspect(schema.states,owner+'.states')
      inspect(schema.matrix?.pairs,owner+'.pairs')
    }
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
 if(config.themes.revision?.version!==53||!org?.excluded?.includes(root))throw Error('Missing preset exclusion '+root)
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

export interface FacetOptionReview {
 config:ThemeBuilderConfig
 owner:string
 axis:VariantAxis
 key:string
 action:'disable'|'detach'|'delete'|'restore'
 consumers?:unknown
}

/** Review a change to an owner-local option across all parts and appearances.
 * Keep dormant coordinates recoverable. Only deletion removes stored paint. */
export function reviewFacetOption({config,owner,axis,key,action,consumers}:FacetOptionReview){
 const conflicts=new Set<string>()
 const pairs=new Set<string>()
 const paths=new Set<string>()
 let count=0
 const report=(candidate?:ThemeBuilderConfig)=>({candidate,pairs:[...pairs],count,conflicts:[...conflicts]})
 try{
  const next=structuredClone(config)
  const {facets,tables}=next.themes.extended
  const facet=facets?.[owner]
  const geometry=owner.startsWith(geometryRoot)
  const matrix=ownerMatrix(next,owner)
  const domain=matrix?.axes[axis]
  if(config.themes.revision?.version!==53||!matrix||!domain?.choices.includes(key)||domain.initial===key)
    throw Error('Choose a non-default option')
  if(!['disable','detach','delete','restore'].includes(action))throw Error('Unknown option action')
  assertMatrix(owner,matrix)
  for(const [id,pair] of Object.entries(matrix.pairs))if(pair[axis]===key)pairs.add(id)
  if(action==='restore'){
    if(!domain.inactive?.[key])throw Error('Already active')
    delete domain.inactive[key]
    if(!Object.keys(domain.inactive).length)delete domain.inactive
  }else{
    const before=readRegistry(config)
    const extras=new Set(Object.entries(tables??{}).filter(([id])=>id===owner||ownsFacetPath(config,owner,id))
      .flatMap(([,t])=>Object.values(t.channels??{})))
    for(const {metadata:{id},type} of before.tokens){
      if(geometry){
        if(pairs.has(geometryContext(owner,id)))paths.add(id)
        continue
      }
      if(type!=='color'||!(ownsFacetPath(config,owner,id)||extras.has(id))||contextOf(matrix,id)!==initialContext(matrix)||id.includes('/state/'))continue
      for(const context of pairs)for(const state of visualOrder)paths.add(visualId(contextPath(id,context),state))
    }
    count=before.tokens.filter(t=>paths.has(t.metadata.id)).length
    const index=dependencyIndex(before.tokens)
    for(const recipe of before.componentRecipes??[]){
      const dependencies=recipeDependencyIds({...before,componentRecipes:[recipe]},{prefix:'alma'},before.tokens)
      for(const path of dependencies)if(paths.has(path))conflicts.add(recipe.id+' → '+path)
    }
    for(const path of paths){
      for(const user of index.reverse.get(path)??[])if(!paths.has(user))conflicts.add(user+' → '+path)
    }
    for(const [id,pair] of Object.entries(matrix.pairs))if(!pairs.has(id)&&pairs.has(pair.parent))
      conflicts.add(id+' inherits '+pair.parent)
    for(const [id,child] of Object.entries(facets??{}))if(child.parent===owner&&[...pairs].some(k=>child.matrix?.pairs[k]))
      conflicts.add(id+' inherits '+owner)
    checkConsumers([...paths],consumers)
    if(geometry)checkConsumers([...paths],config.platform)
    if(conflicts.size)return report()
    if(action==='delete'){
      domain.choices=domain.choices.filter(value=>value!==key)
      delete domain.labels[key]
      if(domain.inactive){
        delete domain.inactive[key]
        if(!Object.keys(domain.inactive).length)delete domain.inactive
      }
      for(const context of pairs)delete matrix.pairs[context]
      if(geometry)next.components.overrides=next.components.overrides.filter(row=>!paths.has(row.id))
      for(const part of Object.keys(facet?.states?.rows??{})){
        if(![...pairs].some(k=>part.endsWith('/'+k)))continue
        if(Object.values(facet!.states!.rows![part]).some(row=>row?.locked))throw Error('Locked state '+part)
        delete facet!.states!.rows![part]
      }
      transferChannelReferences(next,[...paths])
    }else{
      ;(domain.inactive??={})[key]=action==='disable'?'disabled':'detached'
    }
  }
  assertMatrix(owner,matrix)
  const after=readRegistry(next)
  for(const issue of after.diagnostics)if(issue.severity==='error')conflicts.add(issue.id+' · '+issue.message)
  return report(conflicts.size?undefined:next)
 }catch(error){conflicts.add((error as Error).message);return report()}
}
