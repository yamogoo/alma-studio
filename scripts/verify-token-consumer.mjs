import {verifyEntries} from './verify-compiler-entries.mjs'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { initialize, tokenRegistry } from '../packages/core/compiler/dist/index.js'

const root = fileURLToPath(new URL('../', import.meta.url))
const cwd = mkdtempSync(join(tmpdir(), 'alma-token-consumer-'))
const manifest = dir => JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
const write = (name, data) => writeFileSync(join(cwd, name), data)
const read = name => JSON.parse(readFileSync(join(cwd, name), 'utf8'))
const pnpm = (...args) => execFileSync('pnpm', args, {cwd, encoding:'utf8'})

// Resolve private package versions to actual archives, never workspace links.
const overrides = {}
for (const path of ['generators/colors', 'generators/foundations', 'generators/typography',
  'packages/core/tokens', 'packages/tokens', 'packages/core/compiler']) {
  const dir = join(root, path)
  const {name, version} = manifest(dir)
  execFileSync('pnpm', ['pack', '--pack-destination', cwd], {cwd:dir})
  overrides[name] = 'file:./' + name.slice(1).replace('/', '-') + '-' + version + '.tgz'
}
const compiler = manifest(join(root, 'packages/core/compiler'))
write('package.json', JSON.stringify({
  name:'token-consumer', private:true, type:'module', packageManager:manifest(root).packageManager,
  dependencies:{[compiler.name]:overrides[compiler.name]},
  devDependencies:{typescript:compiler.devDependencies.typescript, esbuild:compiler.devDependencies.esbuild},
  pnpm:{overrides},
}))
pnpm('install', '--offline', '--ignore-scripts')
const graph = pnpm('list', '--prod', '--depth', 'Infinity', '--json')
assert.doesNotMatch(graph, /"from":\s*"(?:react|react-dom|vue|@vue\/[^"]+|@alma-tokens\/(?:alma-ui|shadcn)|lucide-react|tailwindcss)"/)
assert.ok(realpathSync(join(cwd, 'node_modules', compiler.name)).startsWith(realpathSync(cwd) + sep))
write('graph.json', graph)
const project = initialize({}).config
write('project.json', JSON.stringify(project))
verifyEntries(cwd,process.env.ALMA_MEASURE_TYPES==='1'?4:1)
write('expected.json', JSON.stringify(tokenRegistry(project).tokens))
write('compile.ts', `
import {exportCoreTokens, stageCoreTokens, tokenRegistry, registryStylesheet, registryTypeScript, prepareRegistry, resolvePackage,
  type ThemeBuilderConfig} from '@alma-tokens/compiler/tokens'
export function transfer(project: ThemeBuilderConfig) {
  const raw = exportCoreTokens(project)
  return stageCoreTokens(raw, {platformEnabled:true}).config
}
export function compile(project: ThemeBuilderConfig, expected: string) {
  const registry = tokenRegistry(project)
  if (JSON.stringify(registry.tokens)!==expected) throw Error('Standalone registry differs from the full compiler')
  const options = {prefix:'alma'}
  const prepared = prepareRegistry(registry, options)
  if (registry.diagnostics.some(d=>d.severity==='error') || prepared.componentRecipes)
    throw Error('Invalid standalone registry')
  return {
    css:registryStylesheet(registry, options, 'css'),
    typed:registryTypeScript(registry, options),
    dtcg:resolvePackage(prepared),
    count:prepared.tokens.length,
  }
}
`)
const check = file => pnpm('exec', 'tsc', '--strict', '--module', 'esnext', '--moduleResolution',
  'bundler', '--target', 'es2022', '--noEmit', file)
check('compile.ts')
pnpm('exec', 'esbuild', 'compile.ts', '--bundle', '--platform=node', '--format=esm',
  '--outfile=engine.mjs', '--metafile=engineMeta.json')
const inputs = Object.keys(read('engineMeta.json').inputs)
assert.equal(inputs.length, 2)
assert.ok(inputs.some(file=>file.endsWith('/@alma-tokens/compiler/dist/tokens.js')))
write('run.mjs', `
import {readFileSync, writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {compile, transfer} from './engine.mjs'
const project = JSON.parse(readFileSync('project.json'))
const expected=readFileSync('expected.json','utf8')
const output = compile(project, expected)
assert.deepEqual(compile(transfer(project), expected), output, 'Standalone transfer changed outputs')
const {css,typed,dtcg,count} = output
if (!count || !css || !typed || !Object.keys(dtcg).length) throw Error('Empty export')
writeFileSync('tokens.css',css)
writeFileSync('generatedTokens.ts',typed)
writeFileSync('tokens.json',JSON.stringify(dtcg))
console.log(count, 'tokens')
`)
execFileSync(process.execPath, ['run.mjs'], {cwd, stdio:'inherit'})
check('generatedTokens.ts')
console.log('Packed Core consumer passed', cwd)
