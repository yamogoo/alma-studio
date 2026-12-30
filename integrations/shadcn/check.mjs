import { execFileSync } from 'node:child_process'
import { openSync,closeSync,existsSync, mkdtempSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { baseline, inspectSource } from './catalog.mjs'

// A network check only reads registry data. No install, add, lifecycle script or
// project mutation is allowed. Inspect the raw differences before generating a candidate.
const {snapshot,expected} = baseline()
if (!process.argv[2]) throw Error('Pass the restored, isolated CLI directory')
const cwd=resolve(process.argv[2])
for (const name of ['components.json','package.json','pnpm-lock.yaml']) {
  if (readFileSync(join(cwd,name),'utf8') !== snapshot.files[name]) throw Error('Unexpected '+name)
}
const cli=JSON.parse(readFileSync(join(cwd,'node_modules/shadcn/package.json'),'utf8'))
if(cli.version!==expected.versions.shadcn) throw Error('Unreviewed CLI')
const output=mkdtempSync(join(cwd,'review-'))
const last=join(cwd,'last-check.json')
const previous=existsSync(last)?JSON.parse(readFileSync(last,'utf8')):null
const write=(name,value)=>writeFileSync(join(output,name),JSON.stringify(value,null,2)+'\n',{flag:'wx'})
function query(args){
  // The CLI can exit before a large piped stdout has drained. Retain the exact
  // response in staging and only parse it after the process has terminated.
  const path=join(output,args[0]+'.json')
  const fd=openSync(path,'wx')
  try {
    execFileSync(process.execPath,[join(cwd,'node_modules/shadcn',typeof cli.bin==='string'?cli.bin:cli.bin.shadcn),...args],
    {cwd,stdio:['ignore',fd,'pipe'],timeout:120000,
      env:{PATH:process.env.PATH,HOME:process.env.HOME,CI:'1',SHADCN_TELEMETRY_DISABLED:'1'}})
  } finally { closeSync(fd) }
  return JSON.parse(readFileSync(path,'utf8'))
}
try {
  const inventory=query(['search','@shadcn','--limit','5000','--json'])
  if(inventory.pagination.hasMore || inventory.items.length!==inventory.pagination.total)throw Error('Partial index')
  const ids=inventory.items.filter(x=>['registry:ui','registry:hook','registry:lib'].includes(x.type)).map(x=>x.name).sort()
  if(ids.some(id=>!/^[a-z0-9][a-z0-9-]*$/.test(id)))throw Error('Invalid registry ID')
  const raw=query(['view',...ids])
  const old=new Map(snapshot.items.map(item=>[item.name,item]))
  const next=new Map(raw.map(item=>[item.name,item]))
  if(next.size!==ids.length || ids.some(id=>!next.has(id)))throw Error('Partial registry response')
  for(const item of raw)for(const file of item.files??[]){
    if(!file.path.startsWith('registry/'+expected.style+'/'))throw Error('Registry variant changed')
    inspectSource(file.path,file.content)
  }
  const summary={checked:new Date().toISOString(),previous:previous?.checked,added:[],removed:[],changed:[],unchanged:[]}
  for(const id of new Set([...old.keys(),...ids])){
    const kind=!old.has(id)?'added':!next.has(id)?'removed':
      JSON.stringify(old.get(id))===JSON.stringify(next.get(id))?'unchanged':'changed'
    summary[kind].push(id)
  }
  write('items.json',raw)
  write('index.json',inventory)
  write('summary.json',summary)
  write('last-check.json',{checked:summary.checked,folder:output})
  renameSync(join(output,'last-check.json'),last)
  console.log(output,summary)
} catch(error) {
  write('error.json',{previous,error:error.message})
  console.error('Check unavailable. Last successful check',previous)
  throw error
}
