import { realpathSync, readdirSync, readFileSync, existsSync } from 'node:fs'
import { join, normalize, relative } from 'node:path'
import ts from 'typescript'
import {execFileSync} from 'node:child_process'
import {isBuiltin} from 'node:module'

// Ask pnpm to evaluate includes, negative patterns and nested workspace globs.
const workspace=JSON.parse(execFileSync('pnpm',['-r','list','--depth','-1','--json'],{encoding:'utf8'}))
const expected=new Set(workspace.map(row=>relative(realpathSync('.'),realpathSync(row.path))).filter(Boolean))
const packages = new Map()
for(const dir of [...expected].sort()){
  if(dir.startsWith('..'))throw Error('External workspace package '+dir)
  const pkg=JSON.parse(readFileSync(join(dir,'package.json'),'utf8'))
  if(!pkg.name||packages.has(pkg.name))throw Error('Missing or duplicate package name in '+dir)
  packages.set(pkg.name,{dir,pkg})
}
const host = /^(?:vue|pinia|alma-icons|alma-brands|@vue\/[^/]+|@tauri-apps\/[^/]+|@alma-tokens\/(?:ds-vue|alma-ui|shadcn)|react|react-dom|@base-ui\/[^/]+|alma-tokens-builder)$/
for (const {dir,pkg} of [...packages.values(),{dir:'.',pkg:JSON.parse(readFileSync('package.json'))}]) {
  if (host.test(pkg.name)) throw Error('Host package in Core: '+dir)
  for(const [id,range] of Object.entries({...pkg.dependencies,...pkg.devDependencies,...pkg.peerDependencies,...pkg.optionalDependencies})) {
    if(host.test(id) || /(?:^|[:/])(?:alma-studio-editor|apps)\//.test(range)) throw Error(dir+'/package.json requires host '+id)
  }
}
const done = new Set()
function check(name, chain = []) {
  if (chain.includes(name)) throw Error('Package cycle ' + [...chain,name].join(' → '))
  if (done.has(name)) return
  const {dir,pkg} = packages.get(name)
  const dependencies = {...pkg.dependencies,...pkg.peerDependencies,...pkg.optionalDependencies}
  for (const target of Object.keys(dependencies)) {
    if (!packages.has(target)) continue
    check(target,[...chain,name])
  }
  done.add(name)
  const provider=dir.startsWith('generators/providers/')
  const cli=dir==='packages/cli'
  const root = existsSync(join(dir,'src')) ? join(dir,'src') : dir
  const files=readdirSync(root,{recursive:true})
  if(provider && existsSync('generators/providers/adapter.mjs'))files.push('../adapter.mjs')
  for (const file of files) {
    if (!/\.[cm]?[jt]sx?$/.test(file) || /^(node_modules|tests|fixtures|examples|dist|scripts|coverage|\.turbo)\//.test(file)) continue
    const filename = join(root,file)
    const source = readFileSync(filename,'utf8')
    for (const {fileName: id} of ts.preProcessFile(source,true,true).importedFiles) {
      const fail = reason => {throw Error(filename+' → '+id+' · '+reason)}
      if (id.startsWith('#')) {
        const rule = pkg.imports?.[id]
        if (!rule || typeof rule !== 'object' || !rule.default) fail('undeclared conditional import')
        for (const path of Object.values(rule)) {
          if (typeof path !== 'string' || !path.startsWith('./src/') || !/\.[jt]s$/.test(path))
            fail('expected local source for each condition')
          const target = realpathSync(join(dir,path))
          if (relative(realpathSync(root),target).startsWith('..')) fail('private import')
        }
        continue
      }
      if (id.startsWith('.')) {
        const path = normalize(join(filename,'..',id))
        if (relative(dir,path).startsWith('..') && !(provider && path==='generators/providers/adapter.mjs') && !/^generators\/types\.[jt]s$/.test(path)) fail('private import')
        continue
      }
      const target = id.split('/').slice(0,id.startsWith('@')?2:1).join('/')
      if(cli && isBuiltin(id))continue
      if (host.test(target) || isBuiltin(id) || target.startsWith('node:')) fail('host dependency')
      // Provider build inputs are bundled. Public declarations still need a real dependency.
      const bundled=provider && !file.match(/\.d\.[cm]?ts$/) && Object.hasOwn(pkg.devDependencies??{},target)
      if (!bundled && !Object.hasOwn(dependencies,target)) fail('undeclared dependency')
      const spec = packages.get(target)?.pkg.exports
      if (spec && id!==target && !Object.hasOwn(spec,'.'+id.slice(target.length))) fail('private subpath')
    }
  }
}
for (const name of packages.keys()) check(name)
const scanned=new Set([...done].map(name=>packages.get(name).dir))
const missing=[...expected].filter(path=>!scanned.has(path))
const unexpected=[...scanned].filter(path=>!expected.has(path))
if(missing.length||unexpected.length)throw Error(JSON.stringify({missing,unexpected}))
console.log('Checked dependency boundaries for',done.size,'packages',JSON.stringify([...scanned].sort()))
