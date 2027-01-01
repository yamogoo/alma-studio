import {scopeDeclarations,declarationBlock,validateCssGraph} from '@alma-tokens/core-tokens/css-scopes'
import {traceDependencies} from './tokenClosure'
import type {ThemeBuilderConfig} from '../domain'
import {authoredContext,resolveAuthored,reviewAuthored,tokenInfo,type AuthoringInfo} from './authored'
import {authoredCssValue} from './authoredExport'
import {isObject,type ExportOptions,type Registry} from './types'

// Delivery snapshots are deliberately separate from editable, multi-mode DTCG.
// Never ship the full project, asset payloads or unselected mode overrides here.
type Entry=Pick<AuthoringInfo,'id'|'layer'|'semanticType'|'geometry'|'typography'> & {value:unknown}
export type AuthoredDelivery=Record<string,Record<string,Entry>>

export function authoredDelivery(config:ThemeBuilderConfig,modes:string[],functions?:readonly import('../functions').FunctionLibrary[],registry?:Registry):AuthoredDelivery{
 const document=config.authoredTokens!
 const {diagnostics}=reviewAuthored(config,document,functions,registry)
 if(diagnostics.length)throw Error(diagnostics.join('\n'))
 return Object.fromEntries(modes.map(mode=>{
  const {rows,resolved}=resolveAuthored(document,{...authoredContext(config,mode,registry),functions})
  return [mode,Object.fromEntries([...rows.keys()].sort().map(path=>{
   const token=resolved.get(path)!
   const {id,layer,semanticType,geometry,typography}=tokenInfo(path,token)
   return [path,{id,layer,semanticType,value:token.$value,...geometry&&{geometry},...typography&&{typography}}]
  }))]
 }))
}

export function selectAuthored(registry:Registry,options:ExportOptions){
 if(!registry.authored)return
 const selected:AuthoredDelivery=Object.create(null)
 for(const [mode,entries] of Object.entries(registry.authored)){
  if(options.context?.appearance&&options.context.appearance!==mode)continue
  const rows=Object.entries(entries).filter(([,entry])=>!options.layers||options.layers.includes(entry.layer))
  if(rows.length)selected[mode]=Object.fromEntries(rows)
 }
 return Object.keys(selected).length?selected:undefined
}

export function authoredStyles(registry:Registry,options:ExportOptions,base:string,scope:'base'|'themes'|'both'='both'){
 const projection=selectAuthored(registry,options)
 if(!projection)return base
 const blocks:string[]=[]
 const first=options.context?.appearance??registry.axes.appearance.default
 for(const [mode,entries] of Object.entries(projection)){
  const plan=registry.authoredWeb?.[mode]
  if(plan){
   if(scope==='base'&&mode!==first)continue
   const byName=new Map(plan.map(row=>[row.name,row]))
   const included=traceDependencies(new Set(plan.filter(row=>Object.hasOwn(entries,row.path)).map(row=>row.name)),
    name=>byName.get(name)?.references??[])
   const qualify=(name:string)=>'--'+options.prefix+'-authored-'+name.slice(2)
   const declarations=new Map<string,string>()
   const writable:string[]=[]
   for(const name of included){
    const item=byName.get(name)!
    const key=qualify(name)
    if(base.includes(key+':'))throw Error(key+' · CSS name collision')
    if(item.input)writable.push(key)
    declarations.set(key,item.css.replace(/var\((--[\w-]+)/g,(_,ref)=>'var('+qualify(ref)))
   }
   validateCssGraph(declarations)
   const theme='[data-theme='+JSON.stringify(mode)+']'
   const selector=scope==='base'?':root':scope==='both'&&mode===first?':root, '+theme:theme
   blocks.push(declarationBlock(selector,declarations)+'\n')
   const boundary=scopeDeclarations(declarations,new Map(),writable)
   if(boundary.size)blocks.push(declarationBlock(scope!=='themes'&&mode===first?'[data-alma-scope]':theme+' [data-alma-scope]',boundary)+'\n')
   continue
  }
  const lines:string[]=[]
  const names=new Set<string>()
  const add=(name:string,value:string)=>{
   if(names.has(name)||base.includes(name+':'))throw Error(name+' · CSS name collision')
   names.add(name)
   lines.push('  '+name+': '+value+';')
  }
  for(const [path,entry] of Object.entries(entries)){
   const name='--'+options.prefix+'-authored-'+path.replace(/[^a-zA-Z0-9_-]/g,'-')
   add(name,authoredCssValue(entry.semanticType,entry.value,entry.geometry))
   if(entry.semanticType==='typography'&&isObject(entry.value))
    add(name+'-letter-spacing',authoredCssValue('letterSpacing',entry.value.letterSpacing))
  }
  const theme='[data-theme='+JSON.stringify(mode)+']'
  if(scope==='base'&&mode!==first)continue
  const selector=scope==='base'?':root':scope==='both'&&mode===first?':root, '+theme:theme
  blocks.push(selector+' {\n'+lines.join('\n')+'\n}\n')
 }
 return base+blocks.join('')
}
