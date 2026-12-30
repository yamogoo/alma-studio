import {palette} from '@primeuix/themes'
import {adapter,steps} from '../adapter.mjs'
export const primeUIX=()=>adapter('primeuix','PrimeUIX','3.1.1',{palette:['50',...steps(100,9,100),'950']},
 ({inputs})=>({families:{palette:palette(inputs.seed)}}))
