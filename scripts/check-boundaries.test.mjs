import assert from 'node:assert/strict'
import {mkdtempSync, mkdirSync, writeFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

const cwd=mkdtempSync(join(tmpdir(),'alma-boundaries-'))
const check=fileURLToPath(new URL('check-boundaries.mjs',import.meta.url))
const write=(name,value)=>writeFileSync(join(cwd,name),typeof value==='string'?value:JSON.stringify(value))
write('package.json',{name:'boundary-fixture',private:true})
write('pnpm-workspace.yaml',"packages:\n  - generators/*\n  - generators/providers/*\n  - '!generators/ignored'\n")
const flat='generators/md3',nested='generators/providers/material'
for(const dir of [flat,nested,'generators/ignored']){
 mkdirSync(join(cwd,dir),{recursive:true})
 write(dir+'/package.json',{name:dir.split('/').at(-1),version:'1.0.0'})
}
write('generators/ignored/index.mjs',"import 'vue'")
mkdirSync(join(cwd,flat,'src'))
const run=pattern=>{
 const r=spawnSync(process.execPath,[check],{cwd,encoding:'utf8'})
 const message=r.stderr+r.stdout
 if(pattern){
  assert.notEqual(r.status,0,message)
  assert.match(message,pattern)
 }else assert.equal(r.status,0,message)
 console.log(pattern?.source??'clean',message.split('\n').find(s=>/^(Error:|Checked)/.test(s)))
}
run()
for(const [dir,file,name] of [[flat,'src/probe.ts','md3'],[nested,'index.mjs','material']]){
 const pkg={name,version:'1.0.0'}
 write(dir+'/package.json',{...pkg,dependencies:{vue:'3'}})
 run(new RegExp(dir+'.*requires host vue'))
 write(dir+'/package.json',pkg)
 write(dir+'/'+file,"import 'vue'")
 run(new RegExp(dir+'/'+file+'.*vue.*host dependency'))
 write(dir+'/'+file,'')
 run()
}
write(nested+'/index.d.ts',"import type {X} from 'missing'")
run(/index.d.ts.*missing.*undeclared/)
write(nested+'/index.d.ts','')
write(flat+'/package.json',{name:'md3',exports:{'.':'./src/probe.ts'}})
write(nested+'/package.json',{name:'material',dependencies:{md3:'workspace:*'}})
write(nested+'/index.mjs',"export * from 'md3/private'")
run(/private subpath/)
write(nested+'/index.mjs','')
write(flat+'/package.json',{name:'md3',dependencies:{material:'workspace:*'}})
run(/Package cycle/)
