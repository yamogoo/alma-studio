import {generate} from '@ant-design/colors'
import {adapter,steps,keyed} from '../adapter.mjs'
const keys=steps(1,10)
export const antDesign=()=>adapter('ant-design','Ant Design','8.0.1',{palette:keys},
 ({mode,inputs})=>({families:{palette:keyed(keys,generate(inputs.seed,
  mode==='dark'?{theme:'dark',backgroundColor:inputs.background}:{}))}}),
 {inputs:{seed:'color',background:'color'}})
