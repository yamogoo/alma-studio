import {shapePresets,packModules,validateShape,schema,type Pack,type ShapeLibrary,type ShapeReference} from '@alma-tokens/tokens/shapes'
import type {ThemeBuilderConfig} from './domain'
import type {AssetScope} from './assetPacks'
import type {ThemeGeometry} from './themeGeometry'

export function shapeLibrary(scope:AssetScope){
  const result:ShapeLibrary={}
  for(const [id,asset] of Object.entries(shapePresets)){
    const pack=id.split('.')[1] as Pack
    if(scope.modules?.[packModules[pack]])result[id]=asset
  }
  return {...result,...scope.assetFiles?.shapes}
}

export function shapeBindings(layers:readonly {geometry?:ThemeGeometry}[]){
  const result:Record<string,ShapeReference>={}
  for(const layer of layers)for(const [key,ref] of Object.entries(layer.geometry?.shapes??{})){
    if(!/^[a-zA-Z][\w-]*$/.test(key)||key in Object.prototype)throw Error('Invalid shape binding '+key)
    const base=result[key]
    result[key]=base?.ref===ref.ref?{ref:ref.ref,parameters:{...base.parameters,...ref.parameters}}:ref
  }
  return result
}
export function shapeManifest(config:ThemeBuilderConfig,tokens?:Set<string>){
  const theme=config.themes.default
  const shapes=shapeLibrary(config)
  const bindings=shapeBindings([theme??{}])
  const scopes:Record<string,Record<string,ShapeReference>>={}
  const graph:Record<string,string[]>={}
  const definitions:ShapeLibrary={}
  function check(id:string,ref:ShapeReference){
    if(!Object.hasOwn(shapes,ref.ref))throw Error('Unavailable shape '+ref.ref+' at '+id)
    const asset=shapes[ref.ref]
    const parameters={...asset.parameters,...ref.parameters}
    validateShape({...asset,parameters})
    definitions[ref.ref]=asset
    const deps=graph[ref.ref]??=[]
    for(const [key,v] of Object.entries(parameters))if((schema(asset.generator)[key].dimension||key==='cornerSmoothing')&&typeof v==='string'){
      if(tokens&&!tokens.has(v))throw Error('Unknown shape token '+v)
      if(!deps.includes(v))deps.push(v)
    }
    if(id!==ref.ref)graph[id]=[ref.ref]
  }
  for(const id of Object.keys(config.assetFiles?.shapes??{}))check(id,{ref:id})
  for(const [key,ref] of Object.entries(bindings))check('geometry.shapes.'+key,ref)
  for(const def of theme?.scopes?.definitions??[])if(def.geometry?.shapes){
    const local=shapeBindings([def])
    for(const [key,ref] of Object.entries(local))check('theme.'+def.id+'.geometry.shapes.'+key,ref)
    scopes[def.id]=local
  }
  if(!Object.keys(definitions).length)return
  return {version:1 as const,definitions,bindings,scopes,graph}
}
export function shapeCss(manifest:NonNullable<ReturnType<typeof shapeManifest>>,prefix:string){
  if(!/^[a-zA-Z][\w-]*$/.test(prefix))throw Error('Invalid Shape CSS prefix')
  const declarations:string[]=[]
  for(const [id,s] of Object.entries(manifest.definitions)){
    const name='--'+prefix+'-'+id.replaceAll('.','-')
    for(const [key,v] of Object.entries(s.parameters))if(schema(s.generator)[key].dimension)
      declarations.push(name+'-'+key+':'+(typeof v==='string'?'var(--'+prefix+'-'+v.replaceAll('.','-')+')':v+(s.scale==='proportional'?'%':'px')))
    if(s.generator==='chevron')declarations.push(name+'-clip:polygon(0 0,calc(100% - var('+name+'-tip)) 0,100% 50%,calc(100% - var('+name+'-tip)) 100%,0 100%,var('+name+'-notch) 50%)')
  }
  return declarations.length?':root{'+declarations.join(';')+'}':''
}
