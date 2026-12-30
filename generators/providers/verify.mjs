// Run against the built optional adapters. Nothing in Core discovers these imports.
import {strict as assert} from 'node:assert'
import {defineConfig,generateScale} from '../../packages/core/compiler/dist/scales.js'
import {material} from './material/dist/index.js'
import {antDesign} from './ant-design/dist/index.js'
import {mantine} from './mantine/dist/index.js'
import {primeUIX} from './primeuix/dist/index.js'
import {radix} from './radix/dist/index.js'
import {fluent} from './fluent/dist/index.js'

const providers=[material(),antDesign(),mantine(),primeUIX(),radix(),fluent()]
function use(colorScaleProviders){return defineConfig({modules:{colorScaleProviders}})}
for(const item of providers){
 use([item])
 use(providers.filter(provider=>item!==provider))
 const inputs=Object.fromEntries(Object.keys(item.inputs).map(name=>[name,{seed:'#8d4632',gray:'#818080',background:'#fafafa'}[name]]))
 const request={mode:'light',inputs,parameters:{}}
 const before=structuredClone(request)
 const output=generateScale(item,request)
 assert.deepEqual(request,before)
 assert.deepEqual(generateScale(item,request),output)
 assert.throws(()=>generateScale(item,{...request,parameters:{unknown:1}}))
 assert.throws(()=>generateScale({...item,generate:()=>({families:{}})},request))
}
use(providers)
use([])
assert.throws(()=>use([radix(),radix()]),/Duplicate/)
const run=(p,inputs,mode='light',parameters={})=>generateScale(p,{mode,inputs,parameters})
for(const [seed,index] of [['#BAD940',5],['#4CA2FF',4]])assert.equal(run(mantine(),{seed}).baseColorIndex,index)
const seed='#BAD940',gray='#808080'
for(const [mode,background,ninth] of [['light','#FFFFFF','#CDEC5D'],['dark','#111111','#BAD940']]){
 const output=run(radix(),{seed,gray,background},mode)
 assert.equal(output.families.accentScale[9].toUpperCase(),ninth)
}
assert.deepEqual(Object.keys(run(material(),{seed},'light',{tones:[0,40,100]}).families.tone),['0','40','100'])
assert.throws(()=>run(material(),{seed},'light',{tones:[500]}))
assert.notDeepEqual(run(fluent(),{seed}),run(fluent(),{seed},'light',{darkCp:0.3,hueTorsion:0.14}))
assert.notDeepEqual(run(antDesign(),{seed,background:'#131313'},'dark'),run(antDesign(),{seed,background:'#292929'},'dark'))
console.log('Six optional color providers, independent registration, native steps, changed options and invalid outputs passed')
