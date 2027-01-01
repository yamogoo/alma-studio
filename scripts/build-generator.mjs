import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { rmSync, readFileSync } from 'node:fs';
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

// The Web ZIP can run offline without a package manager or Vue.
if (packageRoot === resolve(workspaceRoot,'generators/colors')) {
  // The computation registry needs the HCT operation without any palette profiles.
  await build({
    entryPoints: [resolve(packageRoot,'src/tone.ts')],
    outfile: resolve(packageRoot,'dist/tone.js'),
    bundle: true, platform: 'neutral', format: 'esm', target: 'es2022',
    external: ['@material/material-color-utilities'],
  });
  await build({
    entryPoints: [resolve(packageRoot,'src/runtime.ts')],
    outfile: resolve(packageRoot,'dist/runtime.js'),
    bundle: true, platform: 'browser', format: 'esm', target: 'es2022', minify: true,
    legalComments: 'inline',
    banner: {js: '/*!\n' + ['LICENSE','NOTICE','node_modules/@material/material-color-utilities/LICENSE']
      .map(file=>readFileSync(resolve(packageRoot,file),'utf8')).join('\n') + '\n*/'},
  });
}
