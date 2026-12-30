export type ScaleMode='light'|'dark'
export type ScaleParameter={type:'number'|'steps';min:number;max:number}
export type ScaleInput={mode:ScaleMode;inputs:Readonly<Record<string,string>>;parameters:Readonly<Record<string,number|number[]>>}
export type ScaleResult={
 families:Record<string,Record<string,string>>
 baseColorIndex?:number
 diagnostics?:readonly string[]
}
export interface ColorScaleProvider{
 readonly capability:'colorScaleProvider'
 readonly id:string
 readonly label:string
 readonly adapterVersion:string
 readonly upstream:string
 readonly parameterVersion:number
 readonly parameters:Readonly<Record<string,ScaleParameter>>
 readonly inputs:Readonly<Record<string,'color'>>
 readonly outputs:Readonly<Record<string,readonly string[]>>
 readonly modes:readonly ScaleMode[]
 generate(input:ScaleInput):ScaleResult
}

const validKey=(key:string)=>/^[a-z0-9][a-z0-9-]*$/i.test(key)&&!(key in Object.prototype)
const validKeys=(keys:readonly string[])=>Array.isArray(keys)&&keys.length>0&&new Set(keys).size===keys.length&&keys.every(validKey)
export function validateProviders(providers:readonly ColorScaleProvider[]){
 if(!Array.isArray(providers))throw Error('Expected modules.colorScaleProviders to be a list')
 const ids=new Set<string>()
 for(const provider of providers){
  if(!provider||provider.capability!=='colorScaleProvider'||typeof provider.id!=='string'||!validKey(provider.id)||
    !provider.label||!provider.adapterVersion||!provider.upstream||!Number.isInteger(provider.parameterVersion)||provider.parameterVersion<1||
    !validKeys(provider.modes)||provider.modes.some((mode:string)=>mode!=='light'&&mode!=='dark')||
    !validKeys(Object.keys(provider.inputs))||Object.values(provider.inputs).some(type=>type!=='color')||
    !validKeys(Object.keys(provider.outputs))||!Object.values(provider.outputs).every(keys=>validKeys(keys as string[]))||
    typeof provider.generate!=='function')throw Error('Invalid color scale provider')
  if(ids.has(provider.id))throw Error('Duplicate color scale provider '+provider.id)
  for(const [name,option] of Object.entries(provider.parameters as ColorScaleProvider['parameters'])){
   if(!validKey(name)||!['number','steps'].includes(option.type)||!Number.isFinite(option.min)||!Number.isFinite(option.max)||option.min>option.max)
    throw Error('Invalid scale parameter '+name)
  }
  ids.add(provider.id)
 }
 return providers
}

export function providerPin(provider:ColorScaleProvider){
 const {id,adapterVersion,upstream,parameterVersion}=provider
 return {id,adapterVersion,upstream,parameterVersion}
}
const inputColor=/^#[0-9a-f]{6}$/i
const cssColor=/^(?:#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})|(?:rgba?|oklch|color)\((?:display-p3 )?(?:[\d.%, /+-]|none)+\))$/i
function exactKeys(values:object,expected:object){
 return Object.keys(values).length===Object.keys(expected).length&&Object.keys(expected).every(key=>Object.hasOwn(values,key))
}
export function generateScale(provider:ColorScaleProvider,request:ScaleInput):ScaleResult{
 validateProviders([provider])
 if(!provider.modes.includes(request.mode)||!exactKeys(request.inputs,provider.inputs)||
    Object.values(request.inputs).some(value=>!inputColor.test(value)))throw Error('Expected compatible original colors for '+provider.id)
 for(const [name,value] of Object.entries(request.parameters)){
  const spec=provider.parameters[name]
  if(!Object.hasOwn(provider.parameters,name)||!spec)throw Error('Unsupported parameter '+name)
  const list=Array.isArray(value)?value:[value]
  if((spec.type==='steps')!==Array.isArray(value)||!list.length||new Set(list).size!==list.length||
    list.some(n=>!Number.isFinite(n)||n<spec.min||n>spec.max||spec.type==='steps'&&!Number.isInteger(n)))throw Error('Invalid '+name)
 }
 const result=provider.generate(structuredClone(request))
 if(!result?.families||!exactKeys(result.families,provider.outputs))throw Error('Missing or unexpected output family from '+provider.id)
 for(const [family,values] of Object.entries(result.families)){
  const keys=Object.keys(values)
  const selected=Object.entries(request.parameters).find(([name])=>provider.parameters[name].type==='steps')?.[1]
  const expected=Array.isArray(selected)?provider.outputs[family].filter(key=>selected.includes(Number(key))):provider.outputs[family]
  if(!validKeys(keys)||keys.length!==expected.length||keys.some((key,i)=>key!==expected[i]||typeof values[key]!=='string'||!cssColor.test(values[key])))
   throw Error('Invalid native output '+provider.id+'.'+family)
 }
 if(result.baseColorIndex!==undefined&&(!Number.isInteger(result.baseColorIndex)||!Object.values(provider.outputs).some(keys=>keys.includes(String(result.baseColorIndex)))))
  throw Error('Invalid base color index')
 return structuredClone(result)
}
