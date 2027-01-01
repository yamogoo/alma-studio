// The Studio server and offline CLI share this disk projection of alma.project v1.
// Resolution of semantic values and migration of old Core data stay with the compiler.
import * as fs from 'node:fs'
import {join} from 'node:path'
import {createHash,randomUUID} from 'node:crypto'

export const manifestName='alma.project.json'
const initializing='source/.alma.initializing.json'
const max=64*1024*1024
const hash=value=>createHash('sha256').update(value).digest('hex')
function requireValid(value,reason='Invalid project manifest'){
  if(!value)throw Error(reason)
}
function key(value){
  requireValid(typeof value==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(value),'Invalid identity')
  return value
}
function directory(path){
  requireValid(fs.lstatSync(path).isDirectory()&&fs.realpathSync(path)===path,'Choose a real workspace directory')
}
function exists(path){
  return !!fs.lstatSync(path,{throwIfNoEntry:false})
}
function sync(path){
  if(process.platform==='win32')return
  const fd=fs.openSync(path,'r')
  try{fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
}
function read(path,budget){
  const info=fs.lstatSync(path)
  requireValid(info.isFile()&&info.nlink===1&&info.size<=budget.remaining,'Unsafe or oversized project file')
  const fd=fs.openSync(path,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW)
  try{
    const open=fs.fstatSync(fd)
    requireValid(open.dev===info.dev&&open.ino===info.ino&&open.size===info.size)
    budget.remaining-=open.size
    return fs.readFileSync(fd,'utf8')
  }finally{fs.closeSync(fd)}
}
function write(path,text){
  const fd=fs.openSync(path,'wx',0o600)
  try{fs.writeFileSync(fd,text);fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
}
function json(text){
  return JSON.parse(text,(field,value)=>{
    requireValid(!['__proto__','constructor','prototype'].includes(field),'Unsafe JSON field')
    return value
  })
}
function bodyPath(root,path,create=false){
  // All callers derive the expected path from a fixed category and a checked hash.
  const parts=path.split('/')
  const filename=parts.pop()
  let dir=root
  for(const part of parts){
    const next=join(dir,part)
    if(create&&!exists(next)){fs.mkdirSync(next,{mode:0o700});sync(dir)}
    directory(next)
    dir=next
  }
  return [dir,join(dir,filename)]
}
function validate(document){
  const {project,versions,config}=document
  requireValid(Object.keys(document).every(k=>['project','versions','versioning','config','settings','version','format'].includes(k)))
  requireValid(Object.keys(project).every(k=>['id','name','description','archived','created','updated','revision','schema'].includes(k)))
  requireValid(document.format==='alma.project'&&document.version===1&&config&&document.settings)
  requireValid(project?.schema===1&&key(project.id)&&Number.isSafeInteger(project.revision)&&project.revision>0)
  requireValid(versions?.schema===1&&Array.isArray(versions.revisions)&&Object.keys(versions.products).length,'Missing product or history')
  const ids=new Map()
  for(const row of versions.revisions){
    requireValid(!ids.has(key(row.id))&&(row.scopeId==='core'||Object.hasOwn(versions.products,key(row.scopeId))),'Invalid revision')
    requireValid(typeof versions.snapshots[key(row.snapshotRef)]==='string','Missing snapshot')
    ids.set(row.id,row)
  }
  const pin=dep=>{
    const core=ids.get(dep?.revisionId)
    requireValid(core?.scopeId==='core'&&dep.version===core.version,'Missing Core pin')
  }
  for(const product of Object.values(versions.products))pin(product.working?.coreDependency)
  for(const row of ids.values()){
    if(row.parentRevisionId)requireValid(ids.get(row.parentRevisionId)?.scopeId===row.scopeId,'Broken revision parent')
    if(row.scopeId!=='core')pin(row.coreDependency)
  }
}
function projectParts(document,part,loading){
  const history=document.versions
  function sheets(brand){
    if(brand?.version!==3)return
    const seen=new Set()
    brand.sheets=brand.sheets.map(value=>{
      const row=part('sheets',value)
      const id=(loading?row:value).id
      requireValid(typeof id==='string'&&id&&!seen.has(id),'Duplicate or missing sheet')
      seen.add(id)
      return row
    })
  }
  document.config=part('core',document.config)
  // Optional Studio history. Keep the CLI independent of authoring and
  // intern identical Core payloads through the existing content store.
  if(document.versioning!==undefined){
    if(loading)document.versioning=json(part('history',document.versioning,true))
    const store=document.versioning
    requireValid(store?.project===document.project.id&&store.commits&&store.drafts,'Invalid local history')
    for(const inputs of [...Object.values(store.commits).map(row=>row.inputs),...Object.values(store.drafts)]){
      requireValid(inputs?.config,'Missing revision source')
      inputs.config=part('core',inputs.config)
    }
    if(!loading)document.versioning=part('history',JSON.stringify(store),true)
  }
  sheets(document.settings.brand)
  for(const [id,product] of Object.entries(history.products)){
    const category='products/'+key(id)
    if(loading)history.products[id]=part(category,product)
    sheets(history.products[id].working.brand)
    if(!loading)history.products[id]=part(category,product)
  }
  for(const [store,category] of [['snapshots','revisions'],['assets','assets']]){
    for(const id of Object.keys(history[store])){
      key(id)
      history[store][id]=part(category,history[store][id],true)
    }
  }
}
export function planWorkspace(document){
  const data=json(JSON.stringify(document))
  validate(data)
  const files=new Map()
  projectParts(data,(category,value,raw)=>{
    const text=raw?value:JSON.stringify(value)
    requireValid(typeof text==='string','Invalid content')
    const sha256=hash(text)
    const path='source/'+category+'/'+sha256+'.json'
    const payload=raw&&category==='assets'?JSON.stringify(value):text
    files.set(path,payload)
    return {path,sha256}
  },false)
  const manifest=JSON.stringify({workspace:1,...data},null,2)+'\n'
  let bytes=Buffer.byteLength(manifest)
  for(const text of files.values())bytes+=Buffer.byteLength(text)
  requireValid(bytes<=max,'Workspace exceeds size limit')
  return {manifest,files,stamp:hash(manifest)}
}
export function readWorkspace(root,{external=false,pending=false,backup}={}){
  directory(root)
  const budget={remaining:max}
  if(pending)directory(join(root,'source'))
  const manifest=backup??read(join(root,pending?initializing:manifestName),budget)
  if(backup!==undefined){
    budget.remaining-=Buffer.byteLength(backup)
    requireValid(budget.remaining>=0)
  }
  const {workspace,...document}=json(manifest)
  requireValid(workspace===1,'Unsupported workspace version')
  const changed=[]
  const cache=new Map()
  let expanded=0
  projectParts(document,(category,ref,raw)=>{
    requireValid(typeof ref?.sha256==='string'&&/^[a-f0-9]{64}$/.test(ref.sha256))
    const path='source/'+category+'/'+ref.sha256+'.json'
    requireValid(ref.path===path,'Invalid workspace reference')
    if(!cache.has(path))cache.set(path,read(bodyPath(root,path)[1],budget))
    const text=cache.get(path)
    expanded+=Buffer.byteLength(text)
    requireValid(expanded<=max,'Expanded workspace exceeds size limit')
    const value=category==='assets'?json(text):text
    if(hash(value)!==ref.sha256){
      requireValid(external&&!raw,'Source changed or immutable data is damaged')
      changed.push([path,hash(value)])
    }
    return raw?value:json(value)
  },true)
  validate(document)
  return {document,stamp:hash(manifest),change:hash(JSON.stringify(changed)),edited:!!changed.length}
}
export function workspaceStamp(root){
  directory(root)
  return hash(read(join(root,manifestName),{remaining:max}))
}
export function initializeWorkspace(root,document,failpoint){
  directory(root)
  requireValid(!fs.readdirSync(root).length,'Choose an empty directory')
  const plan=planWorkspace(document)
  const stage=join(root,'.alma-stage-'+randomUUID())
  fs.mkdirSync(stage,{mode:0o700})
  try{
    for(const [path,payload] of plan.files){
      const [dir,file]=bodyPath(stage,path,true)
      write(file,payload)
      sync(dir)
    }
    write(join(stage,initializing),plan.manifest)
    sync(join(stage,'source'))
    sync(stage)
    requireValid(fs.readdirSync(root).length===1,'Folder changed during initialization')
    fs.renameSync(join(stage,'source'),join(root,'source'))
    sync(root)
    failpoint?.('staged')
    return recoverWorkspace(root)
  }finally{
    fs.rmSync(stage,{recursive:true,force:true})
  }
}
export function recoverWorkspace(root){
  directory(root)
  requireValid(!exists(join(root,manifestName)),'Workspace already exists')
  const verified=readWorkspace(root,{pending:true})
  fs.renameSync(join(root,initializing),join(root,manifestName))
  sync(root)
  return verified.stamp
}
// The desktop journal and headless builds share a short, synchronous
// commit section. Expensive preparation runs against an optimistic snapshot.
// Publish a nonempty directory atomically. Recovery can only unlink the
// specific dead owner's marker. A successor always has a different nonce.
function recoverWriter(lock){
  const info=fs.lstatSync(lock,{throwIfNoEntry:false})
  if(!info)return
  requireValid(info.isDirectory(),'Unsafe workspace writer')
  const markers=fs.readdirSync(lock)
  if(markers.length){
    const match=/^([1-9]\d{0,9})-([a-f0-9-]{36})$/.exec(markers[0])
    requireValid(markers.length===1&&match&&Number(match[1])<=2147483647,'Unsafe workspace writer')
    try{process.kill(Number(match[1]),0)}
    catch(error){
      if(error.code!=='ESRCH')throw Error('Workspace writer is busy')
      fs.unlinkSync(join(lock,markers[0]))
      fs.rmdirSync(lock)
      return
    }
    throw Error('Workspace writer is busy')
  }
  fs.rmdirSync(lock)
}
export function withWorkspaceWriter(root,commit){
  directory(root)
  const lock=join(root,'.alma-writer')
  const name=process.pid+'-'+randomUUID()
  const stage=fs.mkdtempSync(join(root,'.alma-lock-'))
  try{
    fs.writeFileSync(join(stage,name),'',{flag:'wx',mode:0o600})
    recoverWriter(lock)
    try{fs.renameSync(stage,lock)}
    catch(error){
      if(exists(lock))throw Error('Workspace writer is busy')
      throw error
    }
  }catch(error){
    fs.rmSync(stage,{recursive:true,force:true})
    throw error
  }
  try{return commit()}
  finally{
    fs.unlinkSync(join(lock,name))
    // A contender can acquire the path once the callback has returned.
    try{fs.rmdirSync(lock)}catch(error){
      if(!['ENOENT','ENOTEMPTY','EEXIST'].includes(error.code))throw error
    }
  }
}
export function commitWorkspace(root,plan,expected,failpoint){
  return withWorkspaceWriter(root,()=>commitSnapshot(root,plan,expected,failpoint))
}
function commitSnapshot(root,plan,expected,failpoint){
  const check=()=>{
    const disk=readWorkspace(root,{external:!!expected.change})
    requireValid(disk.stamp===expected.stamp&&(!expected.change||disk.change===expected.change),'Workspace changed')
  }
  check()
  const temp=join(root,'.alma-write-'+randomUUID())
  try{
    for(const [path,payload] of plan.files){
      const [dir,file]=bodyPath(root,path,true)
      if(exists(file)){
        requireValid(read(file,{remaining:max})===payload,'Conflicting project content')
        continue
      }
      write(file,payload)
      sync(dir)
    }
    write(temp,plan.manifest)
    failpoint?.('staged')
    check()
    fs.renameSync(temp,join(root,manifestName))
    sync(root)
    failpoint?.('renamed')
    return plan.stamp
  }finally{
    if(exists(temp))fs.unlinkSync(temp)
  }
}
