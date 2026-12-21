import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const root = fileURLToPath(new URL('../../../apps/examples/', import.meta.url))
let checked = false
await build({
  root,
  configFile: `${root}vite.config.mts`,
  mode: 'production',
  logLevel: 'warn',
  build: { write: false },
  plugins: [{
    name: 'verify-web-without-tauri',
    enforce: 'pre',
    resolveId(id) {
      if (id.startsWith('@tauri-apps/')) throw new Error(`Optional native dependency is unavailable: ${id}`)
    },
    generateBundle(_, bundle) {
      for (const output of Object.values(bundle)) {
        if (output.type !== 'chunk') continue
        for (const id of Object.keys(output.modules)) {
          assert.doesNotMatch(id, /[/\\]@tauri-apps[/\\+]/)
          assert.doesNotMatch(id, /[/\\]runtime[/\\]tauriSource\.ts$/)
        }
      }
      checked = true
    },
  }],
})
assert.ok(checked)
console.log('Default Vue web entry compiled with all Tauri dependency resolutions blocked.')
