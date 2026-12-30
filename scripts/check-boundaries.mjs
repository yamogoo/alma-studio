import { realpathSync, readdirSync, readFileSync, existsSync } from 'node:fs'
import { join, normalize, relative } from 'node:path'
import ts from 'typescript'

const packages = new Map()
for (const parent of ['generators','packages','packages/core']) {
  if (!existsSync(parent)) continue
  for (const child of readdirSync(parent)) {
    const dir = join(parent, child)
    if (child.startsWith('.') || !existsSync(join(dir,'package.json'))) continue
    const pkg = JSON.parse(readFileSync(join(dir,'package.json')))
    packages.set(pkg.name,{dir,pkg})
  }
}
const host = /^(?:vue|pinia|alma-icons|alma-brands|@vue\/[^/]+|@tauri-apps\/[^/]+|@alma-tokens\/(?:ds-vue|alma-ui|shadcn)|react|react-dom|@base-ui\/[^/]+|alma-tokens-builder)$/
for (const {dir,pkg} of [...packages.values(),{dir:'.',pkg:JSON.parse(readFileSync('package.json'))}]) {
  if (host.test(pkg.name)) throw Error('Host package in Core: '+dir)
  for(const [id,range] of Object.entries({...pkg.dependencies,...pkg.devDependencies,...pkg.peerDependencies,...pkg.optionalDependencies})) {
    if(host.test(id) || /(?:^|[:/])(?:alma-studio-editor|apps)\//.test(range)) throw Error(dir+' requires host '+id)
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
  if (!/^(generators\/|packages\/core\/|packages\/tokens$)/.test(dir)) return
  const root = existsSync(join(dir,'src')) ? join(dir,'src') : dir
  for (const file of readdirSync(root,{recursive:true})) {
    if (!/\.[jt]s$/.test(file) || /^(node_modules|tests|dist|scripts)\//.test(file)) continue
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
        if (relative(dir,path).startsWith('..') && !/^generators\/types\.[jt]s$/.test(path)) fail('private import')
        continue
      }
      const target = id.split('/').slice(0,id.startsWith('@')?2:1).join('/')
      if (host.test(target) || target.startsWith('node:')) fail('host dependency')
      if (!Object.hasOwn(dependencies,target)) fail('undeclared dependency')
      const spec = packages.get(target)?.pkg.exports
      if (spec && id!==target && !Object.hasOwn(spec,'.'+id.slice(target.length))) fail('private subpath')
    }
  }
}
for (const name of packages.keys()) check(name)
console.log('Checked dependency boundaries for',done.size,'packages')
