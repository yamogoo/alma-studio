import {readFileSync,writeFileSync,realpathSync} from 'node:fs'
import {join,sep} from 'node:path'
import {spawnSync} from 'node:child_process'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'

export function verifyEntries(cwd,repeats=1){
 const read=name=>readFileSync(join(cwd,name),'utf8')
 const write=(name,text)=>writeFileSync(join(cwd,name),text)
 const require=createRequire(join(cwd,'package.json'))
 const compiler=realpathSync(join(cwd,'node_modules/@alma-tokens/compiler'))
 assert(compiler.startsWith(realpathSync(cwd)+sep))
 const tsc=require.resolve('typescript/bin/tsc')
 const esbuild=require('esbuild')
 const entries={
  root:`import {initialize,latestCoreRevision,assertCurrentCore} from '@alma-tokens/compiler'
const p=initialize({}).config
assertCurrentCore(p)
if(p.themes.revision?.version!==latestCoreRevision)throw Error('revision')`,
  authoring:readFileSync(new URL('first-export.ts',import.meta.url),'utf8'),
  tokens:`import {tokenRegistry,prepareRegistry,resolvePackage,registryStylesheet,registryTypeScript} from '@alma-tokens/compiler/tokens'
const registry=tokenRegistry(JSON.parse(${JSON.stringify(read('project.json'))}))
const options={prefix:'alma'}
if(!registry.tokens.length || !registryStylesheet(registry,options,'css') || !registryTypeScript(registry,options) ||
 !Object.keys(resolvePackage(prepareRegistry(registry,options))).length)throw Error('empty delivery')`,
  scales:`import {generateScale} from '@alma-tokens/compiler/scales'
const result=generateScale({capability:'colorScaleProvider',id:'manual',label:'Manual',adapterVersion:'1',upstream:'fixture',
parameterVersion:1,parameters:{},inputs:{seed:'color'},outputs:{tone:['a','b']},modes:['light'],
generate:({inputs})=>({families:{tone:{a:inputs.seed,b:'#ffffff'}}})},{mode:'light',inputs:{seed:'#123456'},parameters:{}})
if(JSON.stringify(Object.entries(result.families.tone))!==JSON.stringify([['a','#123456'],['b','#ffffff']]))throw Error('scale')`,
 }
 const invalid={root:"initialize({revision:'old'})",authoring:"blankProject('on')",tokens:"tokenRegistry(42)",scales:"generateScale(false, false)"}
 const errors=[]
 // Check the two compatibility paths without a TS loader.
 for(const [path,symbol] of [['editor/tokenProject','blankProject'],['editor/dtcg/types','EXTENSION']]){
  const file=path.split('/').at(-1)+'.mjs'
  write(file,"import {"+symbol+"} from '@alma-tokens/compiler/"+path+"'\nif (!"+symbol+") throw Error('missing export')")
  const result=spawnSync(process.execPath,[file],{cwd,encoding:'utf8'})
  assert.equal(result.status,0,result.stderr)
 }

 for(const [name,code]of Object.entries(entries)){
  write(name+'.ts',code)
  write(name+'-invalid.ts',code+'\n'+invalid[name])
 }
 write('combined.ts',Object.keys(entries).map(n=>"import './"+n+".js'").join('\n'))
 for(const resolution of ['Bundler','NodeNext']){
  for(const name of [...Object.keys(entries),'combined']){
   const opts=['--strict','--target','ES2022','--skipLibCheck','false','--allowImportingTsExtensions','false',
    '--moduleResolution',resolution,'--module',resolution==='Bundler'?'ESNext':'NodeNext','--pretty','false']
   const times=[]
   function type(file,extra){
    const result=spawnSync(process.execPath,[tsc,...opts,...extra,file],{cwd,encoding:'utf8',maxBuffer:8e6})
    if(result.error)throw result.error
    return {code:result.status,text:result.stdout+result.stderr}
   }
   const file=name+'.ts'
   let r
   for(let i=0;i<repeats;i++){
    const start=performance.now()
    r=type(file,resolution==='Bundler'?['--noEmit']:['--outDir','node'])
    times.push(Math.round(performance.now()-start))
    if(r.code)errors.push(resolution+' '+name)
   }
   if(r.code)write(resolution+'-'+name+'-errors.log',r.text)
   const counts=[...r.text.matchAll(/error (TS\d+)/g)].map(m=>m[1])
   if(r.code)console.error(r.text.slice(0,5000))
   let negative
   if(name!=='combined'){
    const result=type(name+'-invalid.ts',['--noEmit'])
    negative=result.text.split('\n').filter(line=>line.includes(name+'-invalid.ts(')).join('\n')
    if(!result.code||!/TS(2345|2322|2769)/.test(negative))errors.push(name+' negative '+result.text.slice(0,240))
   }
   const output=resolution==='Bundler'?name+'.mjs':'node/'+name+'.js'
   if(resolution==='Bundler'){
    const build=esbuild.buildSync({absWorkingDir:cwd,entryPoints:[file],outfile:output,platform:'node',format:'esm',bundle:true,minify:true,metafile:true})
    write(name+'.meta.json',JSON.stringify(build.metafile))
   }
   const runtime=spawnSync(process.execPath,[output],{cwd,encoding:'utf8'})
   if(runtime.status!==0)errors.push(output+' '+runtime.stderr.slice(-500))
   console.log(JSON.stringify({compiler,name,resolution,times,diagnostics:counts.length,ts5097:counts.filter(c=>c==='TS5097').length,negative,runtime:runtime.status}))
  }
 }
 assert.deepEqual(errors,[])
}
