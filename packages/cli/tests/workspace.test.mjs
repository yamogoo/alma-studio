import {spawnSync} from 'node:child_process'
import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {mkdtempSync,readFileSync,writeFileSync,renameSync,realpathSync,rmSync,symlinkSync,statSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {initializeWorkspace,readWorkspace,planWorkspace,commitWorkspace,recoverWorkspace,withWorkspaceWriter,manifestName} from '../workspace.mjs'

function setup(t){
  const base=realpathSync(mkdtempSync(join(tmpdir(),'alma-folder-')))
  const root=mkdtempSync(join(base,'source-'))
  t.after(()=>rmSync(base,{recursive:true,force:true}))
  const id=randomUUID(),scope=randomUUID(),asset=randomUUID()
  const config={schemaVersion:53,opaque:{alias:'custom.foo'}}
  const document={format:'alma.project',version:1,project:{schema:1,id:randomUUID(),revision:1,name:'Example'},
    config,settings:{brand:{version:3,sheets:[{id:'A',sections:[]},{id:'B',sections:[]}]}},
    versions:{schema:1,notes:{},assets:{[asset]:'data:image/png;base64,AAAA'},
      revisions:[{scopeId:'core',id,version:'0.0.1',snapshotRef:id}],
      snapshots:{[id]:JSON.stringify({config})},
      products:{[scope]:{name:'Sample',working:{coreDependency:{revisionId:id,version:'0.0.1'}}}}}}
  return {base,root,document,scope}
}
test('relocation and document saves preserve pinned content and independent sheets',t=>{
  const {base,root,document}=setup(t)
  const stamp=initializeWorkspace(root,document)
  const target=join(base,'moved')
  renameSync(root,target)
  assert.deepEqual(readWorkspace(target).document,document)
  const before=planWorkspace(document)
  const stats=new Map([...before.files.keys()].map(path=>[path,statSync(join(target,path)).mtimeMs]))
  document.settings.brand.sheets[0].title='changed'
  document.project.revision++
  const after=planWorkspace(document)
  assert.equal([...after.files.keys()].filter(path=>!stats.has(path)).length,1)
  assert.throws(()=>commitWorkspace(target,after,{stamp},()=>{throw Error('interrupt')}),/interrupt/)
  assert.equal(readWorkspace(target).stamp,stamp)
  commitWorkspace(target,after,{stamp})
  assert.throws(()=>commitWorkspace(target,before,{stamp}),/changed/)
  assert.deepEqual(readWorkspace(target).document,document)
  for(const [path,time] of stats)assert.equal(statSync(join(target,path)).mtimeMs,time)
})
test('explicit initialization recovery and external working edits',t=>{
  const {root,document}=setup(t)
  assert.throws(()=>initializeWorkspace(root,document,()=>{throw Error('interrupt')}),/interrupt/)
  assert.throws(()=>readWorkspace(root))
  const stamp=recoverWorkspace(root)
  assert.throws(()=>recoverWorkspace(root))
  const manifest=JSON.parse(readFileSync(join(root,manifestName)))
  const path=join(root,manifest.config.path)
  writeFileSync(path,JSON.stringify({...document.config,extra:true}))
  assert.throws(()=>readWorkspace(root),/changed/)
  const disk=readWorkspace(root,{external:true})
  assert.ok(disk.edited)
  disk.document.project.revision++
  commitWorkspace(root,planWorkspace(disk.document),{stamp,change:disk.change})
  assert.ok(readWorkspace(root).document.config.extra)
})
test('rejects wrong schema, symlink, missing pin, path traversal, local metadata and unrelated files',t=>{
  const {base,root,document,scope}=setup(t)
  initializeWorkspace(root,document)
  const manifest=join(root,manifestName)
  const original=readFileSync(manifest,'utf8')
  const data=JSON.parse(original)
  for(const value of [{...data,workspace:2},{...data,project:{...data.project,root}},{...data,config:{...data.config,path:'../outside'}}]){
    writeFileSync(manifest,JSON.stringify(value))
    assert.throws(()=>readWorkspace(root))
  }
  writeFileSync(manifest,original)
  const path=join(root,data.config.path)
  renameSync(path,join(base,'outside'))
  symlinkSync(join(base,'outside'),path)
  assert.throws(()=>readWorkspace(root))
  document.versions.products[scope].working.coreDependency.revisionId=randomUUID()
  assert.throws(()=>planWorkspace(document),/pin/)
  assert.throws(()=>initializeWorkspace(root,document),/empty/)
  assert.equal(readFileSync(manifest,'utf8'),original)
})
test('optional local history shares identical config files and rejects modified history',t=>{
  const {root,document}=setup(t)
  const head=randomUUID(),main=randomUUID(),branch=randomUUID()
  const history={schema:1,project:document.project.id,main,active:branch,
    commits:{[head]:{inputs:{config:document.config}}},drafts:{},releases:[],
    branches:{[main]:{head},[branch]:{head}}}
  document.versioning=history
  const plan=planWorkspace(document)
  const paths=[...plan.files.keys()]
  assert.equal(paths.filter(p=>p.startsWith('source/core/')).length,1)
  initializeWorkspace(root,document)
  assert.deepEqual(readWorkspace(root).document,document)
  writeFileSync(join(root,JSON.parse(plan.manifest).versioning.path),'{}')
  assert.throws(()=>readWorkspace(root,{external:true}),/damaged/)
  history.project=randomUUID()
  assert.throws(()=>planWorkspace(document),/history/)
})

test('a competing writer cannot commit and releasing a failed writer preserves the snapshot',t=>{
  const {root,document}=setup(t)
  const stamp=initializeWorkspace(root,document)
  const before=readWorkspace(root)
  const plan=planWorkspace(document)
  assert.throws(()=>withWorkspaceWriter(root,()=>{
    assert.throws(()=>commitWorkspace(root,plan,{stamp}),/busy/)
    throw Error('Interrupted')
  }),/Interrupted/)
  assert.deepEqual(readWorkspace(root),before)
  assert.equal(commitWorkspace(root,plan,{stamp}),stamp)
})

test('a writer killed during a commit does not prevent recovery',t=>{
  const {root,document}=setup(t)
  const stamp=initializeWorkspace(root,document)
  const url=new URL('../workspace.mjs',import.meta.url).href
  const code=`import {withWorkspaceWriter} from ${JSON.stringify(url)}
    withWorkspaceWriter(process.argv[1],()=>process.exit(42))`
  const child=spawnSync(process.execPath,['--input-type=module','-e',code,root])
  assert.equal(child.status,42)
  assert.equal(commitWorkspace(root,planWorkspace(document),{stamp}),stamp)
})
