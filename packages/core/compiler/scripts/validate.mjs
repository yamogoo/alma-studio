// Run after building @alma-tokens/compiler. stdout is a machine-readable report.
import {readFileSync} from 'node:fs'
import {assertCurrentCore,initialize,latestCoreRevision,validateSystem} from '../dist/index.js'
const [profile='release',source=String(latestCoreRevision)]=process.argv.slice(2)
if(!['core','production','release','live'].includes(profile))throw Error('Expected core, production, release or live')
const preset=/^\d+$/.test(source)
if(preset && source!==String(latestCoreRevision)){
  throw Error('Unsupported Core '+source+'. This build requires Core '+latestCoreRevision+'.')
}
const config=preset?initialize({revision:latestCoreRevision}).config:JSON.parse(readFileSync(source,'utf8'))
assertCurrentCore(config)
const revision=preset?source:'working'
const report=validateSystem({config,revision,coreRevision:String(latestCoreRevision),profile,scope:'core'})
console.log(JSON.stringify(report))
if(report.blockers)process.exitCode=1
