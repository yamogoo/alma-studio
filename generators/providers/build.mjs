import {build} from 'esbuild'
import {readFileSync,existsSync,writeFileSync} from 'node:fs'
import {dirname,join,resolve} from 'node:path'

const {peerDependencies}=JSON.parse(readFileSync('package.json','utf8'))
const {metafile}=await build({
 entryPoints:['index.mjs'],external:Object.keys(peerDependencies??{}),bundle:true,format:'esm',target:'es2022',platform:'neutral',
 mainFields:['module','main'],outfile:'dist/index.js',legalComments:'eof',metafile:true,
})
const notices=new Map()
for(const path of Object.keys(metafile.inputs)){
 if(!resolve(path).includes('/node_modules/'))continue
 let dir=dirname(resolve(path))
 while(dir!==dirname(dir)&&!existsSync(join(dir,'package.json')))dir=dirname(dir)
 if(dir===process.cwd())continue
 const pkg=JSON.parse(readFileSync(join(dir,'package.json'),'utf8'))
 if(!pkg.name||notices.has(pkg.name))continue
 const file=['LICENSE','LICENSE.md','LICENSE.txt','LICENSE.MIT','license','license.md'].find(name=>existsSync(join(dir,name)))
 if(!file)throw Error('Missing license for '+pkg.name+' in '+dir)
 notices.set(pkg.name,[pkg.name+'@'+pkg.version,pkg.license,readFileSync(join(dir,file),'utf8')].join('\n'))
}
writeFileSync('dist/THIRD_PARTY.txt',[...notices.values()].join('\n\n'))
