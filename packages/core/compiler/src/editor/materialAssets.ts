import {systemProcedures} from '@alma-tokens/tokens/procedural'
import { materialOwners, paperMesh, standardMaterials, validateMaterials,
  type MaterialConfig, type MaterialPreset, type MaterialMode } from '@alma-tokens/tokens/materials'
import {validateAssetFiles, type AssetFiles, type MaterialAsset, type AssetScope} from './assetPacks'
import type { ThemeBuilderConfig } from './domain'

type Scope = AssetScope & {themes:Pick<ThemeBuilderConfig['themes'],'surfaceMaterials'>}
const appearances:MaterialMode[] = ['light','dark']
export const meshAsset:MaterialAsset = {
  version:1, name:'Mesh Gradient', folder:'module://paperShaders', source:paperMesh.id,
  license:paperMesh.license, preset:{kind:'procedural',provider:paperMesh.id,fallback:'none'}
}

// Project the library into the existing MaterialConfig boundary for runtime and
// portable products. No mutation of a pinned revision or its legacy bindings.
export function projectMaterials(scope:Scope):MaterialConfig|undefined {
  const legacy = scope.themes.surfaceMaterials
  const assets = scope.assetFiles?.materials
  const enabled = !!scope.modules?.paperShaders
  const active=!!scope.modules?.proceduralMaterials
  if (!assets && !enabled && !active && !JSON.stringify(legacy??{}).includes('module://proceduralMaterials/')) return legacy
  const result:MaterialConfig = {...legacy, materials:{...legacy?.materials}}
  const presets = result.materials!
  for (const [id,asset] of Object.entries(assets??{})) {
    const preset:MaterialPreset = {...asset.preset,label:asset.name}
    if (preset.procedure && !active)preset.unavailable=true
    if (preset.provider && !enabled) preset.unavailable = true
    presets[id]=preset
    for (const mode of appearances) {
      const patch=asset.appearances?.[mode]
      if (!patch) continue
      const current=result.modes?.[mode]
      result.modes={...result.modes,[mode]:{materials:{...current?.materials,[id]:patch}}}
    }
  }
  for(const [id,preset] of Object.entries(systemProcedures)){
    if(active)presets[id]=preset
    else if(materialUses(result,id).length)presets[id]={...preset,unavailable:true}
  }
  if (enabled || Object.values(presets).some(p=>p.extends===paperMesh.id||p.layers?.includes(paperMesh.id)) ||
      materialOwners.some(owner=>legacy?.components?.[owner]?.defaults?.material===paperMesh.id ||
        legacy?.materialRecipes?.[owner]?.material===paperMesh.id)) {
    presets[paperMesh.id]={...meshAsset.preset,label:meshAsset.name,...(!enabled && {unavailable:true})}
  }
  return result
}

// Migrate only when opening a working draft for editing. Stock overrides remain
// patches of the built-ins. Label collisions affect paths, never the stable ID.
export function materialDraft(scope:Scope) {
  const original=scope.assetFiles
  const files:AssetFiles={...original,images:{...original?.images},datasets:{...original?.datasets},
    folders:[...original?.folders??['images','data']],materials:{...original?.materials}}
  const bindings:MaterialConfig=JSON.parse(JSON.stringify(scope.themes.surfaceMaterials??{}))
  const assets=files.materials!
  const names=new Set([...files.folders,...Object.values(assets).map(a=>a.folder+'/'+a.name),
    ...Object.values(files.datasets).map(a=>a.folder+'/'+a.name),
    ...Object.entries(files.images).map(([key,a])=>a.folder+'/'+scope.assets?.[key]?.name)])
  const folder='materials'
  if(!files.folders.includes(folder))files.folders.push(folder)
  for(const [id,preset] of Object.entries(bindings.materials??{})){
    if(Object.hasOwn(standardMaterials,id))continue
    if(id===paperMesh.id||Object.hasOwn(systemProcedures,id)){delete bindings.materials![id];continue}
    if(Object.hasOwn(assets,id))throw Error('Conflicting material '+id)
    const {label,unavailable,...definition}=preset
    const title=label?.trim().replace(/[\\/:\x00-\x1f]/g,'-')||id
    let name=title
    for(let n=2;names.has(folder+'/'+name)||name==='.'||name==='..';n++)name=title+' '+n
    names.add(folder+'/'+name)
    const asset:MaterialAsset={name,folder,version:1,preset:definition}
    for (const mode of appearances) {
      const entries=bindings.modes?.[mode]?.materials
      if (entries?.[id]) {
        (asset.appearances??={})[mode]=entries[id]
        delete entries[id]
      }
    }
    assets[id]=asset
    delete bindings.materials![id]
  }
  validateAssetFiles({...scope,assetFiles:files})
  validateMaterials(projectMaterials({...scope,assetFiles:files,themes:{surfaceMaterials:bindings}})??{})
  return {files,bindings}
}

export function materialUses(config:MaterialConfig, id:string){
  const uses:string[]=[]
  for(const [key,entry] of Object.entries(config.materials??{}))
    if(entry.extends===id)uses.push('materials.'+key+'.extends')
    else if(entry.layers?.includes(id))uses.push('materials.'+key+'.layers')
  for(const owner of materialOwners){
    if(config.components?.[owner]?.defaults?.material===id)uses.push('components.'+owner+'.defaults.material')
    if(config.materialRecipes?.[owner]?.material===id)uses.push('materialRecipes.'+owner+'.material')
  }
  return uses
}

export function materialGraph(config:MaterialConfig,graph:Record<string,string[]>,inputs:{consumer:string;id:string}[]){
  const missing:string[]=[]
  const retained=new Set<string>()
  function link(owner:string,id:string){
    const edges=graph[owner]??=[]
    if(!edges.includes(id))edges.push(id)
  }
  function visit(owner:string,id:string){
    if(id==='none')return
    const node=id.startsWith('module://')?id:'material:'+id
    link(owner,node)
    if(retained.has(id))return
    retained.add(id)
    const preset=config.materials?.[id]??standardMaterials[id]
    if(!preset||preset.unavailable){missing.push(owner+' → '+id);return}
    if(preset.procedure)link(node,'module:proceduralMaterials')
    if(preset.provider)link(node,'module:paperShaders')
    const parent=preset.extends??standardMaterials[id]?.extends
    if(parent)visit(node,parent)
    for (const layer of preset.layers??[]) visit(node, layer)
    for(const patch of [preset,...appearances.map(m=>config.modes?.[m]?.materials?.[id])])
      for(const ref of Object.values(patch?.bindings??{}))if(ref)link(node,ref)
  }
  for(const {consumer,id} of inputs)visit(consumer,id)
  return {retained,missing}
}

// Inputs are retained build nodes, never arbitrary user strings or descriptions.
export function deliverMaterials(config:MaterialConfig,graph:Record<string,string[]>,consumers:Record<string,unknown>){
  const inputs:{consumer:string;id:string}[]=[]
  function inspect(consumer:string,value:unknown){
    if(!value||typeof value!=='object')return
    for(const [key,child] of Object.entries(value)){
      if(key==='material'){
        for(const id of Array.isArray(child)?child:[child])if(typeof id==='string')inputs.push({consumer,id})
      }else if(key!=='$extensions'&&key!=='metadata')inspect(consumer,child)
    }
  }
  for(const [id,data] of Object.entries(consumers))inspect(id,data)
  for(const owner of materialOwners){
    const id=config.materialRecipes?.[owner]?.material??config.components?.[owner]?.defaults?.material
    if(id)inputs.push({consumer:owner,id})
  }
  const {retained,missing}=materialGraph(config,graph,inputs)
  const result:MaterialConfig={...config}
  if(config.materials)result.materials=Object.fromEntries(Object.entries(config.materials).filter(([id])=>retained.has(id)))
  if(config.modes)result.modes=Object.fromEntries(Object.entries(config.modes).map(([key,patch])=>
    [key,{materials:Object.fromEntries(Object.entries(patch.materials??{}).filter(([id])=>retained.has(id)))}]))
  return {config:result,missing,provider:Object.values(result.materials??{}).some(p=>p.provider)}
}
