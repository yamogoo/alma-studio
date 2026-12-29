import { visualizer } from 'rollup-plugin-visualizer'
import { build } from 'vite'

const filename = '.reports/core.html'

await build({
  configFile: false,
  build: {
    write: false,
    minify: false,
    lib: {
      entry: {
        compiler: 'packages/core/compiler/src/index.ts',
        tokens: 'packages/core/tokens/src/index.ts',
        exporters: 'packages/core/exporters/src/index.ts',
      },
      formats: ['es'],
    },
  },
  plugins: [visualizer({ filename, title: 'Alma Core', gzipSize: true, brotliSize: true })],
})

console.log(`Core bundle report written to ${filename}`)
