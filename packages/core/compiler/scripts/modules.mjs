import {readdirSync,unlinkSync} from 'node:fs'
import {build} from 'esbuild'

// Internal entry points keep their existing specifiers, with one shared ESM
// implementation for the editor. Standalone bundles retain their own catalog.
const entryPoints=readdirSync('src',{recursive:true})
 .filter(path=>path.endsWith('.ts')&&!path.endsWith('.d.ts'))
 .map(path=>'src/'+path)
const result=await build({entryPoints,minifyWhitespace:true,metafile:true,bundle:true,splitting:true,platform:'neutral',mainFields:['module','main'],
 format:'esm',outbase:'src',outdir:'dist/modules',chunkNames:'chunks/[hash]'})

// Content hashes change with source edits. Do not pack obsolete generated chunks.
for(const file of readdirSync('dist/modules/chunks')){
 const path='dist/modules/chunks/'+file
 if(/^[A-Z0-9]{8}\.js$/.test(file)&&!Object.hasOwn(result.metafile.outputs,path))unlinkSync(path)
}
