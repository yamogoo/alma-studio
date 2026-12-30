import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const root = dirname(fileURLToPath(import.meta.url))
const hash = text => createHash('sha256').update(text).digest('hex')
const read = file => readFileSync(file, 'utf8')
const json = file => JSON.parse(read(file))
const order = values => [...new Set(values)].sort()
const same = (left, right) => JSON.stringify(left) === JSON.stringify(right)
const reject = message => { throw Error(message) }

// Registry input is data. Never load a candidate module during capture or review.
export function inspectSource(path, text) {
  const tree = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true)
  if (tree.parseDiagnostics.length) reject('Invalid TypeScript in ' + path)
  const imports = [], slots = [], signals = [], handlers = [], exports = []
  function visit(node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      if (node.moduleSpecifier) imports.push(node.moduleSpecifier.text)
      if (node.exportClause && ts.isNamedExports(node.exportClause))
        exports.push(...node.exportClause.elements.map(x => x.name.text))
    }
    if (ts.isCallExpression(node) &&
        (node.expression.kind === ts.SyntaxKind.ImportKeyword || node.expression.getText(tree) === 'require')) {
      if (!node.arguments.length || !ts.isStringLiteral(node.arguments[0])) reject('Dynamic source in ' + path)
      imports.push(node.arguments[0].text)
    }
    if (ts.isJsxAttribute(node)) {
      const key = node.name.getText(tree)
      if (key === 'data-slot' && node.initializer && ts.isStringLiteral(node.initializer)) slots.push(node.initializer.text)
      if (/^on[A-Z]/.test(key)) handlers.push(key)
      if (/^(aria-|data-)/.test(key) && key !== 'data-slot') signals.push(key)
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
  if (imports.some(id => /^(?:@radix-ui\/|radix-ui(?:\/|$))/.test(id))) reject('Wrong primitive base in ' + path)
  const primitives = order(imports.filter(id => id.startsWith('@base-ui/react/')))
  for (const id of ['dialog','select','button','input']) {
    if (path === 'src/components/ui/'+id+'.tsx' && !primitives.includes('@base-ui/react/'+id))
      reject('Missing Base UI ' + id)
  }
  return { imports:order(imports), primitives, exports:order(exports), slots:order(slots),
    signals:order(signals), handlers:order(handlers) }
}

export function inspect(snapshot) {
  const { files, items, inventory } = snapshot
  if (snapshot.base !== 'base' || snapshot.registry !== 'https://ui.shadcn.com/r') reject('Unreviewed registry or base')
  const config = JSON.parse(files['components.json'])
  const pkg = JSON.parse(files['package.json'])
  const lock = files['pnpm-lock.yaml']
  if (config.style !== 'base-nova' || config.iconLibrary !== 'lucide' || !config.tsx || config.rsc)
    reject('Unreviewed registry configuration')
  const lines = lock.split('\n')
  const versions = {}
  for (const name of ['shadcn', '@base-ui/react', 'lucide-react', 'react', 'react-dom', 'tailwindcss']) {
    const row = lines.findIndex(line => line === '      '+(name.startsWith('@')?"'"+name+"'":name)+':')
    const version = row > 0 && lines[row+2]?.trim().match(/^version: (\d+\.\d+\.\d+)/)?.[1]
    if (!version || !lines.some(line => line === '  '+(name.startsWith('@')?"'"+name+'@'+version+"'":name+'@'+version)+':')) reject('Missing locked ' + name)
    versions[name] = version
  }
  if (versions.shadcn !== pkg.devDependencies.shadcn) reject('CLI pin differs from dependency lock')
  const lookup = new Map(items.map(item => [item.name,item]))
  if (lookup.size !== items.length || inventory.pagination.hasMore || inventory.pagination.total !== inventory.items.length)
    reject('Incomplete or ambiguous inventory')
  const ids = order(inventory.items.filter(item => item.type === 'registry:ui').map(item => item.name))
  const ui = {}
  for (const item of items) {
    for (const dep of item.registryDependencies ?? []) if (!lookup.has(dep)) reject('Missing registry dependency ' + dep)
    for (const file of item.files ?? []) {
      if (!file.path.startsWith('registry/'+config.style+'/')) reject('Unexpected registry path ' + file.path)
      if (file.content) inspectSource(file.path,file.content)
    }
  }
  for (const id of ids) {
    const item = lookup.get(id)
    if (item?.type !== 'registry:ui') reject('Missing metadata for ' + id)
    const path = 'src/components/ui/'+id+'.tsx'
    if (!item.files?.length) {
      if (files[path] || id !== 'form') reject('Missing registry source ' + id)
      ui[id] = { status:'metadata-only' }
      continue
    }
    if (!files[path]) reject('Missing generated source ' + path)
    const info = inspectSource(path,files[path])
    ui[id] = { status:'captured', sha256:hash(files[path]), upstream:hash(JSON.stringify(item)),
      dependencies:order(item.registryDependencies ?? []), ...info }
  }
  for (const [path, content] of Object.entries(files)) {
    if (path.startsWith('src/') && /\.tsx?$/.test(path) && !path.startsWith('src/components/ui/'))
      inspectSource(path,content)
    if (!/^(?:src\/[\w./-]+|package\.json|components\.json|pnpm-lock\.yaml|tsconfig\.json|vite\.config\.ts|index\.html|LICENSE\.md)$/.test(path) ||
        path.split('/').some(part => !part || part === '..' || part === '.')) reject('Invalid file path '+path)
    if (path.startsWith('src/components/ui/') && !Object.hasOwn(ui,path.split('/').pop().replace(/\.tsx$/,'')))
      reject('Unlisted component ' + path)
  }
  return { versions, style:config.style, ui, lock:hash(lock), content:hash(JSON.stringify(snapshot)) }
}

export function capture(stage, inventory, items) {
  const paths = ['package.json','components.json','pnpm-lock.yaml','tsconfig.json','vite.config.ts','index.html']
  for (const entry of readdirSync(join(stage,'src'),{recursive:true,withFileTypes:true})) {
    if (entry.isSymbolicLink()) reject('Unexpected source symlink')
    if (entry.isFile()) paths.push(relative(stage,join(entry.parentPath,entry.name)))
  }
  const files = Object.fromEntries(paths.sort().map(path => [path,read(join(stage,path))]))
  files['LICENSE.md'] = read(join(stage,'node_modules/shadcn/LICENSE.md'))
  return {registry:'https://ui.shadcn.com/r', base:'base', inventory,
    items:items.toSorted((a,b)=>a.name.localeCompare(b.name,'en')), files}
}

export function restore(snapshot, expected, target) {
  const actual = inspect(snapshot)
  if (!same(actual, expected)) reject('Snapshot mismatch. Preserve the existing installation.')
  if (existsSync(target)) reject('Restore requires a new directory')
  mkdirSync(target)
  for (const [path, source] of Object.entries(snapshot.files)) {
    const out = join(target,path)
    mkdirSync(dirname(out),{recursive:true})
    writeFileSync(out,source,{flag:'wx'})
  }
}

export function baseline() {
  const snapshot = json(join(root,'base-nova.json'))
  const expected = json(join(root,'inventory.json'))
  if (!same(inspect(snapshot),expected)) reject('Registry baseline differs from reviewed inventory')
  return {snapshot,expected}
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const {snapshot,expected} = baseline()
  if (process.argv[2]) restore(snapshot,expected,resolve(process.argv[2]))
  console.log(expected.versions, Object.keys(expected.ui).length,'registry entries',
    Object.values(expected.ui).filter(x=>x.status==='captured').length,'source components',expected.content)
}
