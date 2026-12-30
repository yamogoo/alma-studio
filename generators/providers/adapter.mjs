export const steps=(first,count,increment=1)=>Array.from({length:count},(_,index)=>String(first+index*increment))
export const keyed=(keys,values)=>Object.fromEntries(keys.map((key,i)=>[key,values[i]]))
export function adapter(id,label,upstream,outputs,generate,{inputs={seed:'color'},parameters={}}={}){
 return {id,label,upstream,capability:'colorScaleProvider',adapterVersion:'1.0.0',parameterVersion:1,
  modes:['light','dark'],inputs,parameters,outputs,generate}
}
