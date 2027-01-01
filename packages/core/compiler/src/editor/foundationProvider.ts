import {createFoundationSystemConfig,generateFoundations} from '@alma-tokens/foundations'
import type {TokenProvider} from '@alma-tokens/core-tokens/scale-contract'

/** Optional host adapter. The foundations package owns every numeric step. */
export const spacingProvider:TokenProvider={
 id:'alma.spacing',label:'Foundation spacing',capability:'tokenProvider',
 adapterVersion:'1.0.0',parameterVersion:1,upstream:'@alma-tokens/foundations@0.1.0',
 modes:['light','dark'],inputs:{},parameters:{spacingBase:{type:'number',min:0.01,max:100,initial:1}},
 generate({parameters}){
  const config=createFoundationSystemConfig({spacingBase:Number(parameters.spacingBase)})
  return generateFoundations(config).filter(row=>row.kind==='spacing').map(row=>({
   key:row.name,type:'spacing',value:{value:row.value,unit:'px'}
  }))
 }
}
