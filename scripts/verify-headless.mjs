import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const cwd = mkdtempSync(join(tmpdir(),'alma-public-'))
for (const path of ['package.json','.npmrc','pnpm-workspace.yaml','pnpm-lock.yaml','scripts','generators','packages/core','packages/cli','packages/tokens']) {
  cpSync(path,join(cwd,path),{recursive:true,filter:path=>!/(^|\/)(node_modules|dist|\.turbo|coverage)(\/|$)/.test(path)})
}
if (/alma-studio-editor|alma-tokens-builder|@alma-tokens\/alma-ui|(?:^|[ '"@/])(?:vue|alma-icons|alma-brands)@/m.test(readFileSync(join(cwd,'pnpm-lock.yaml'),'utf8'))) throw Error('Host dependency in Core lockfile')
const run = (command,...args) => execFileSync(command,args,{cwd,stdio:'inherit',env:{...process.env,VITEST_MAX_WORKERS:'2'}})
run('pnpm','install','--frozen-lockfile')
run(process.execPath,'scripts/check-boundaries.mjs')
run(process.execPath,'scripts/check-boundaries.test.mjs')
for (const task of ['build','typecheck','test']) run('pnpm','-r','--workspace-concurrency=1','run',task)
run('pnpm','verify:generators')
run(process.execPath,'scripts/verify-token-consumer.mjs')
