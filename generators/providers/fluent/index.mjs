import {getBrandTokensFromPalette} from './upstream/utils/getBrandTokensFromPalette.ts'
import {adapter,steps} from '../adapter.mjs'
const control={type:'number',min:0,max:1}
export const fluent=()=>adapter('fluent','Fluent 2','95441fe3a9da5aab6a6bdf21a4418885a20d8818',
 {brand:steps(10,16,10)},({inputs,parameters})=>({families:{brand:getBrandTokensFromPalette(inputs.seed,parameters)}}),
 {parameters:{darkCp:control,lightCp:control,hueTorsion:{type:'number',min:-1,max:1}}})
