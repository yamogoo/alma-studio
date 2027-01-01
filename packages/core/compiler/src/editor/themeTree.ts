import type {ExtensionGroup,ThemeBuilderConfig} from './domain'

/** Ordered membership only. A group never owns paint or an exported identity. */
export type ThemeDirectory=ExtensionGroup[]
export type TreeEdit =
 | {action:'create';label:string;parent:string;id:string}
 | {action:'rename';id:string;label:string}
 | {action:'resetName';id:string}
 | {action:'move';id:string;parent:string;before?:string}
 | {action:'ungroup';id:string}
export const treeRoot='archetypes'
export type TreeItem={value:string;label:string}
export function defaultDirectory(groups:readonly {standalone:boolean;items:TreeItem[];id:string;label:string}[],ungrouped:TreeItem[]){
 const root:ExtensionGroup={id:treeRoot,label:'Archetypes',tokens:[]}
 const directory=[root]
 for(const group of groups){
   const tokens=group.items.map(item=>item.value)
   if(group.standalone)root.tokens.push(...tokens)
   else{
     const id='group/'+group.id
     root.tokens.push(id)
     directory.push({id,label:group.label,tokens})
   }
 }
 root.tokens.push(...ungrouped.map(item=>item.value))
 return directory
}
export function validateDirectory(directory:ThemeDirectory){
 if(!Array.isArray(directory)||directory[0]?.id!==treeRoot)throw Error('Missing archetype root')
 validateMembership(directory,id=>id.startsWith('group/'),id=>{
  if(!/^(archetypes|themes\/extends)\/[^/]+$/.test(id))throw Error('Invalid archetype ID '+id)
 })
}

/** Root and leaf vocabularies belong to the caller. Membership is always ordered. */
export function validateMembership(directory:ThemeDirectory,isGroup:(id:string)=>boolean,leaf:(id:string)=>void){
 const index=new Map(directory.map(group=>[group.id,group]))
 if(index.size!==directory.length)throw Error('Duplicate group ID')
 const seen=new Set<string>([directory[0].id])
 const stack=[directory[0]]
 while(stack.length){
  const group=stack.pop()!
  if(typeof group.label!=='string'||!group.label.trim()||!Array.isArray(group.tokens))throw Error('Invalid group '+group.id)
  for(const id of group.tokens){
    if(typeof id!=='string'||seen.has(id))throw Error('Duplicate or cyclic member '+id)
    seen.add(id)
    if(isGroup(id)){
      const child=index.get(id)
      if(!child)throw Error('Missing group '+id)
      stack.push(child)
    }else leaf(id)
  }
 }
 for(const id of index.keys())if(!seen.has(id))throw Error('Unreachable or cyclic group '+id)
}
export function effectiveDirectory(config:ThemeBuilderConfig,defaults:ThemeDirectory,items:TreeItem[]){
 const saved=config.themes.extended.organization?.archetypes
 if(!saved)return defaults
 const ids=new Set(saved.flatMap(group=>group.tokens))
 const extra=items.filter(item=>!ids.has(item.value))
 if(!extra.length)return saved
 return [{...saved[0],tokens:[...saved[0].tokens,...extra.map(item=>item.value)]},...saved.slice(1)]
}
export function editDirectory(config:ThemeBuilderConfig,directory:ThemeDirectory,items:TreeItem[],edit:TreeEdit,presetNames?:ReadonlyMap<string,string>){
 if(config.themes.revision?.version!==53)throw Error('Editable groups require Core 53')
 const next=directory.map(group=>({...group,tokens:[...group.tokens]}))
 const index=new Map(next.map(group=>[group.id,group]))
 const entries=new Map(items.map(item=>[item.value,item.label]))
 const group=index.get(edit.id)
 const parent=next.find(item=>item.tokens.includes(edit.id))
 if(edit.id===treeRoot)throw Error('Structural root cannot move')
 if(edit.action!=='create'&&!parent)throw Error('Missing tree member '+edit.id)
 if(edit.action==='move'||edit.action==='create'){
   const dest=index.get(edit.parent)
   if(!dest)throw Error('Invalid destination '+edit.parent)
   if(edit.action==='create'){
     if(!edit.id.startsWith('group/')||index.has(edit.id))throw Error('Duplicate or invalid group ID')
     const created={id:edit.id,label:edit.label.trim(),tokens:[]}
     next.push(created)
     index.set(created.id,created)
   }else parent!.tokens.splice(parent!.tokens.indexOf(edit.id),1)
   const position=edit.action==='move'&&edit.before?dest.tokens.indexOf(edit.before):dest.tokens.length
   if(position<0)throw Error('Missing insertion target')
   dest.tokens.splice(position,0,edit.id)
 }else if(edit.action==='ungroup'){
   if(!group)throw Error('Missing group '+edit.id)
   parent!.tokens.splice(parent!.tokens.indexOf(edit.id),1,...group.tokens)
   next.splice(next.indexOf(group),1)
 }else{
   const name=edit.action==='rename'?edit.label:presetNames?.get(edit.id)
   if(name===undefined||edit.action==='resetName'&&!group&&!edit.id.startsWith('archetypes/'))throw Error('No preset name for '+edit.id)
   if(!name.trim())throw Error('Enter a name')
   if(group)group.label=name.trim()
   else entries.set(edit.id,name.trim())
 }
 validateDirectory(next)
 for(const node of next){
   const names=new Set<string>()
   for(const id of node.tokens){
     const label=(index.get(id)?.label??entries.get(id)??id).trim().toLowerCase()
     if(names.has(label))throw Error('Duplicate name in '+node.label+' · '+label)
     names.add(label)
   }
 }
 const extended=config.themes.extended
 if(edit.action==='resetName'&&!group){
  const path='theme/default/'+edit.id
  const schema=extended.facets?.[path]
  if(schema){
   delete schema.label
   if(!Object.keys(schema).length)delete extended.facets![path]
  }
 }else if(edit.action==='rename'&&!group){
  const path=edit.id.startsWith('archetypes/')?'theme/default/'+edit.id:edit.id
  const schema=(extended.facets??={})[path]??={}
  schema.label=edit.label.trim()
 }
 ;(extended.organization??={version:1,sections:[]}).archetypes=next
}
