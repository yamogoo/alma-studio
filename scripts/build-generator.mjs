import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const packageRoot = process.cwd();
const workspaceRoot = fileURLToPath(new URL('../', import.meta.url));
rmSync(resolve(packageRoot, 'dist'), { recursive: true, force: true });
await build({
  entryPoints: [resolve(packageRoot, 'src/index.ts')],
  outfile: resolve(packageRoot, 'dist/index.js'),
  bundle: true,
  platform: 'neutral',
  target: 'es2022',
  format: 'esm',
  sourcemap: true,
  external: ['@material/material-color-utilities'],
});
execFileSync(process.execPath, [resolve(workspaceRoot, 'node_modules/typescript/bin/tsc'), '-p', resolve(packageRoot, 'tsconfig.build.json')], { stdio: 'inherit' });
