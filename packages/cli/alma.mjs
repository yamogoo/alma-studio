#!/usr/bin/env node
import {parseArgs} from 'node:util'
import {createInterface} from 'node:readline'
import {fileURLToPath} from 'node:url'
import {tmpdir} from 'node:os'
import {basename,dirname,join,resolve} from 'node:path'
import {lstatSync,realpathSync,readFileSync,readdirSync,writeFileSync,renameSync,rmSync,mkdtempSync,symlinkSync,mkdirSync,existsSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {initializeWorkspace,readWorkspace} from './workspace.mjs'

const here=dirname(fileURLToPath(import.meta.url))
const meta=JSON.parse(readFileSync(join(here,'package.json'),'utf8'))
const help=`alma init DIRECTORY [--name NAME] [--product NAME] [--core-revision N]
  [--template TEMPLATE] [--foundation PROFILE] [--platform TARGET]
  [--interactive | --non-interactive] [--build] [--example] [--install]
alma inspect DIRECTORY
alma validate DIRECTORY
alma build DIRECTORY --product UUID [--dom off|safe]
alma export DIRECTORY --product UUID --format dtcg|extended [--dom off|safe]
alma diff BEFORE.tokens.json AFTER.tokens.json
Use --json for structured output. Use --version for tool versions.
The example requires --build. Only --install installs its dependencies, from cache.`
const flags=['interactive','non-interactive','build','example','install','json','version','help']
const commands={init:['name','product','platform','foundation','core-revision','template','interactive','non-interactive','build','example','install'],
 inspect:[],validate:[],build:['product','dom'],export:['product','format','dom'],diff:[]}
const options=Object.fromEntries([...flags,...Object.values(commands).flat()].map(key=>[key,{type:flags.includes(key)?'boolean':'string'}]))
function parse(args){
 const {values,positionals,tokens}=parseArgs({args,options,allowPositionals:true,tokens:true})
 const [command,...paths]=positionals
 const names=new Set()
 for(const token of tokens)if(token.kind==='option'){
  if(names.has(token.name))throw Error('Duplicate option --'+token.name)
  names.add(token.name)
 }
 if(!values.version&&!values.help){
  if(!Object.hasOwn(commands,command))throw Error('Choose a command with --help')
  for(const name of names)if(name!=='json'&&!commands[command].includes(name))throw Error('Unexpected option --'+name)
  if(paths.length!==(command==='diff'?2:1)||paths.some(p=>!p.trim()))throw Error('Supply explicit paths. See --help')
 }
 return {values,command,paths}
}
const info=path=>lstatSync(path,{throwIfNoEntry:false})
function read(path){
 const stat=info(path)
 if(!stat?.isFile()||stat.size>64*1024*1024)throw Error('Expected a regular artifact below 64 MiB')
 return readFileSync(path,'utf8')
}
function status(root,id){
 const dir=join(root,'packages',id)
 if(!info(join(root,'packages'))?.isDirectory()||!info(dir)?.isDirectory())return 'absent'
 try{
  const manifest=JSON.parse(read(join(dir,'alma.build.json')))
  return manifest.id===id?{revision:manifest.revision,working:manifest.working,dom:manifest.dom}:'invalid'
 }catch{return 'unmanaged'}
}
// Resolve only dependencies installed alongside this CLI, never inside an
// input project. Stage a flat view for both npm and pnpm node layouts.
function tools(){
 const modules=mkdtempSync(join(tmpdir(),'alma-tools-'))
 try{
  for(const [name,version] of Object.entries({...meta.dependencies,...meta.peerDependencies})){
   let path
   for(let dir=here;;dir=dirname(dir)){
    const candidate=join(dir,'node_modules',name)
    if(existsSync(join(candidate,'package.json'))){path=realpathSync(candidate);break}
    if(dirname(dir)===dir)break
   }
   if(!path||JSON.parse(read(join(path,'package.json'))).version!==version)throw Error('Install the pinned '+name+' '+version+' alongside Alma')
   mkdirSync(dirname(join(modules,name)),{recursive:true})
   symlinkSync(path,join(modules,name),'dir')
  }
  return modules
 }catch(error){rmSync(modules,{recursive:true,force:true});throw error}
}
async function build(engine,root,snapshot,id,mode='safe',format='standard'){
 if(!['safe','off'].includes(mode))throw Error('Unsupported DOM policy')
 const modules=tools()
 try{
  return await engine.compile(root,snapshot.document,id,mode,format,modules,()=>{
   const next=readWorkspace(root)
   return next.stamp===snapshot.stamp&&next.change===snapshot.change
  })
 }finally{rmSync(modules,{recursive:true,force:true})}
}
async function prompt(values,defaults){
 const input=createInterface({input:process.stdin,terminal:false})
 const answers=input[Symbol.asyncIterator]()
 try{
  for(const [key,choices] of Object.entries(defaults)){
   if(values[key]!==undefined)continue
   process.stderr.write(key+' ['+choices+'] ')
   const answer=await answers.next()
   if(answer.done)throw Error('Incomplete setup')
   if(answer.value.trim())values[key]=answer.value.trim()
  }
 }finally{input.close()}
}
function example(root,id,install){
 const dir=join(root,'example')
 mkdirSync(dir)
 const {vue,vite}=meta.dependencies
 // Bundle only the separately installed distribution, never a source tree.
 const runtime='@alma-tokens/alma-ui'
 const modules=tools()
 const vendor=join(dir,'vendor')
 mkdirSync(vendor)
 let archive
 try{
  const kit=realpathSync(join(modules,runtime))
  const pkg=JSON.parse(read(join(kit,'package.json')))
  if(pkg.name!==runtime||Object.keys(pkg.exports).some(key=>!key.startsWith('./compiled/')))
   throw Error('Install the compiled runtime distribution')
  const [result]=JSON.parse(execFileSync('npm',['pack','--offline','--ignore-scripts','--json','--pack-destination',vendor],{cwd:kit,encoding:'utf8',stdio:'pipe'}))
  archive='file:vendor/'+result.filename
 }finally{rmSync(modules,{force:true,recursive:true})}
 const manifest={name:'example',private:true,type:'module',packageManager:'pnpm@10.34.10',
   pnpm:{overrides:{[runtime]:archive}},scripts:{build:'vite build'},
   dependencies:{['@alma-local/product-'+id]:'file:../packages/'+id,vue,[runtime]:archive},devDependencies:{vite}}
 writeFileSync(join(dir,'package.json'),JSON.stringify(manifest,null,2)+'\n')
 const name='@alma-local/product-'+id
 writeFileSync(join(dir,'index.html'),'<div id="app"></div><script type="module" src="./main.js"></script>')
 writeFileSync(join(dir,'main.js'),`import {createApp,h} from 'vue'
import {Button,ThemeScope,settings} from '${name}'
import '${name}/theme.css'
import '${name}/components.css'
createApp({render:()=>h(ThemeScope,{settings,theme:'light'},()=>h(Button,null,()=>'Example'))}).mount('#app')
`)
 if(install)execFileSync('pnpm',['install','--offline','--ignore-scripts','--ignore-workspace','--ignore-pnpmfile'],{cwd:dir,stdio:['ignore','pipe','pipe']})
}
async function init(engine,path,values){
 if(values.interactive&&values['non-interactive'])throw Error('Choose a single interaction mode')
 if(values.example&&!values.build||values.install&&!values.example)throw Error('Use --build with --example, and --example with --install')
 if(path===dirname(path))throw Error('Choose a new or empty project directory')
 const parent=realpathSync(dirname(path))
 const root=join(parent,basename(path))
 if(root===parent||info(root)&&(!info(root).isDirectory()||readdirSync(root).length))throw Error('Choose a new or empty project directory')
 const name=basename(root)
 if(values.interactive||process.stdin.isTTY&&!process.env.CI&&!values['non-interactive']&&!values.json){
  const defaults=engine.defaults()
  await prompt(values,{name,product:'Product',template:defaults.template,'core-revision':defaults.revision,
    platform:defaults.platform+' · '+defaults.platforms.join('/'),foundation:'automatic'})
 }
 if(values.foundation==='automatic')delete values.foundation
 const document=engine.create(values.name??name,values.product??'Product',values)
 const description=engine.describe(document)
 const id=description.products[0].id
 const stage=mkdtempSync(join(parent,'.alma-init-'))
 try{
  initializeWorkspace(stage,document)
  if(!values.json)console.error(JSON.stringify({target:root,...description}))
  if(values.build)await build(engine,stage,readWorkspace(stage),id)
  if(values.example)example(stage,id,values.install)
  if(info(root)&&(!info(root).isDirectory()||readdirSync(root).length))throw Error('Target changed')
  renameSync(stage,root)
  return {root,...description,build:status(root,id),example:!!values.example}
 }catch(error){
  rmSync(stage,{force:true,recursive:true})
  if(error.signal)throw error
  if(error.status)throw Error('Local build or offline dependency step failed. Initialization rolled back.')
  throw error
 }
}
async function execute(args){
 const {values,command,paths}=parse(args)
 if(values.help)return {help}
 if(values.version)return {cli:meta.version,compiler:meta.compilerVersion}
 const adapter=join(here,'project.mjs')
 if(!existsSync(adapter))throw Error('Install the assembled Alma CLI with the Vue compiler')
 const engine=await import('./project.mjs')
 if(command==='diff')return engine.diff(...paths.map(read))
 const path=resolve(paths[0])
 if(command==='init')return init(engine,path,values)
 if(!info(path)?.isDirectory())throw Error('Choose a real project directory')
 const root=realpathSync(path)
 const snapshot=readWorkspace(root)
 const description=engine.describe(snapshot.document)
 if(command==='inspect'||command==='validate'){
  for(const p of description.products)p.build=status(root,p.id)
  return {root,stamp:snapshot.stamp,...description}
 }
 if(!description.products.some(p=>p.id===values.product))throw Error('Choose a ProductDS UUID listed by inspect')
 if(command==='export'&&!['dtcg','extended'].includes(values.format))throw Error('Choose dtcg or extended')
 const result=await build(engine,root,snapshot,values.product,values.dom,values.format==='extended'?'extended':'standard')
 return {...result,manifest:JSON.parse(read(join(result.root,'alma.build.json'))),...command==='export'&&{artifacts:join(result.root,'tokens')}}
}
export async function main(args){
 const json=args.includes('--json')
 try{
  const result=await execute(args)
  if(json)console.log(JSON.stringify({ok:true,...result}))
  else if(result.help)console.log(help)
  else if(result.cli)console.log('Alma '+result.cli+' · compiler '+(result.compiler??'unavailable'))
  else{
   const {manifest,...publicResult}=result
   console.log(JSON.stringify({...publicResult,...manifest&&{product:manifest.id,core:manifest.core,platform:manifest.platform,dom:manifest.dom}},null,2))
  }
 }catch(error){
  const code=error.signal?'INTERRUPTED':error.code??'INVALID'
  const message=error.signal?'Operation interrupted':error.status?'Local compilation failed':error.message
  if(json)console.log(JSON.stringify({ok:false,code,message}))
  else console.error('Alma · '+message)
  process.exitCode=error.signal?130:1
 }
}
if(process.argv[1]&&realpathSync(process.argv[1])===fileURLToPath(import.meta.url))await main(process.argv.slice(2))
