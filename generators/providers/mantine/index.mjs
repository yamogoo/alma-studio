import {generateColorsMap,generateColors} from '@mantine/colors-generator'
import {adapter,steps,keyed} from '../adapter.mjs'
const keys=steps(0,10)
export const mantine=()=>adapter('mantine','Mantine','9.9.3',{palette:keys},({inputs})=>({
 families:{palette:keyed(keys,generateColors(inputs.seed))},
 baseColorIndex:generateColorsMap(inputs.seed).baseColorIndex
}))
