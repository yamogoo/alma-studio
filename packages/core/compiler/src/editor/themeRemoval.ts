import type {ThemeBuilderConfig} from './domain'
import {readRegistry} from './dtcg/registry'
import {dependencyIndex} from './dtcg/tokenClosure'
import {recipeDependencyIds} from './dtcg/recipes'
import {removeElement,customRoot} from './themeDefinitions'
import {treeRoot,validateDirectory,type ThemeDirectory} from './themeTree'

export interface RemovalScope {
 config:ThemeBuilderConfig
 directory:ThemeDirectory
 id:string
 consumers?:unknown
}
const ownerPath=(id:string)=>id.startsWith(customRoot)?id:'theme/default/'+id

/** Review on a detached snapshot. Do not retain a registry in the editor. */
export function reviewThemeRemoval({config,directory,id,consumers}:RemovalScope){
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
 if(roots.length){
  const registry=readRegistry(config)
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
  const relationships=next.themes.revision!.relative??{}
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
      const schema=candidate.themes.extended.facets?.[root]
      if(root.startsWith(customRoot)){
        for(const element of schema?.elements??[])candidate=removeElement(candidate,element,consumers)
      }else{
        const org=candidate.themes.extended.organization!
        ;(org.excluded??=[]).push(root)
      }
      if(candidate.themes.extended.facets)delete candidate.themes.extended.facets[root]
    }
    if(roots.length){
      const after=readRegistry(candidate)
      for(const problem of after.diagnostics)if(problem.severity==='error')conflicts.add(problem.id+' · '+problem.message)
      const surviving=new Set(after.tokens.map(t=>t.metadata.id))
      for(const path of paths)if(surviving.has(path))conflicts.add('Still generated '+path)
    }
    if(!conflicts.size)return {candidate,names,owners,count:paths.size,conflicts:[] as string[]}
   }catch(error){conflicts.add((error as Error).message)}
 }
 return {names,owners,count:paths.size,conflicts:[...conflicts]}
}
