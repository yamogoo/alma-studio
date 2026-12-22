import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';

// Bundle the worker's TS implementation in memory. No browser, dev server or Vue runtime.
const {outputFiles} = await build({
  stdin:{resolveDir:process.cwd(), contents:`
    import {defaultConfig} from './src/theme/editor/domain';
    import {normalizeEditorConfig} from './src/theme/editor/normalizeConfig';
    import {readRegistry} from './src/theme/editor/dtcg/registry';
    import {componentSheets,webFiles} from './src/theme/editor/dtcg/recipeCss';
    import {registryStylesheet} from './src/theme/editor/dtcg/css';
    import {exportComponentRecipes} from './src/theme/editor/tokenIo';
    const config=normalizeEditorConfig(defaultConfig()), registry=readRegistry(config), options={prefix:'alma'};
    export const globalCss=()=>registryStylesheet(registry,options,'css');
    export const recipes=()=>exportComponentRecipes(config);
    export const compile=()=>globalCss()+componentSheets(registry,options).map(sheet=>sheet.css+sheet.overrides).join('');
    export default webFiles(registry,options);
  `}, bundle:true, platform:'node', format:'esm', write:false,
});
const {default:files,globalCss,recipes,compile} = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
for (const [name,source] of Object.entries(files)) {
  const path = join('dist/system',name);
  await mkdir(dirname(path),{recursive:true});
  await writeFile(path,source);
}

if (process.argv.includes('--measure')) {
  const times=[];
  for(let i=0;i<5;i++){
    const start=performance.now();
    compile();
    times.push(performance.now()-start);
  }
  console.log('Render times (ms)',times);
  const tokens=files['tokens.css']+files['themes.css'];
  const button=files['components/button.css'],input=files['components/input.css'];
  const bundles={global:globalCss(),tokens,button,input,withButton:tokens+button,withInput:tokens+button+input,
    components:files['components.css'],full:files['alma.css'],recipes:recipes()};
  for(const [name,source] of Object.entries(bundles)) console.log(name,Buffer.byteLength(source),gzipSync(source).length,
    source.match(/--[\w-]+:/g)?.length ?? 0,source.match(/{/g)?.length);
}

// The standalone composition reuses the production Vue adapters and Prism.
const { build: buildRuntime } = await import('vite');
await buildRuntime({
  publicDir:false,
  define:{'process.env.NODE_ENV':'"production"'},
  build:{
    outDir:'dist/system/composition',
    lib:{entry:'src/theme/editor/workbench/product/compositionRuntime.ts',name:'AlmaComposition',formats:['iife'],fileName:()=> 'runtime.js',cssFileName:'runtime'},
    rollupOptions:{output:{inlineDynamicImports:true}},
  },
});
