// Run after building @alma-tokens/compiler. stdout is a machine-readable report.
import {readFileSync} from 'node:fs'
import {initialize,validateSystem} from '../dist/index.js'
const [profile='release',source='46']=process.argv.slice(2)
if(!['core','production','release','live'].includes(profile))throw Error('Expected core, production, release or live')
const preset=['44','45','46','47'].includes(source)
const config=preset?initialize(source==='44'?{}:{revision:Number(source)}).config:JSON.parse(readFileSync(source,'utf8'))
const revision=preset?source:'working'
const report=validateSystem({config,revision,coreRevision:revision,profile,scope:'core'})
console.log(JSON.stringify(report))
if(report.blockers)process.exitCode=1
