import type {Density,Platform} from './product.ts'
import type {PlatformContext,PlatformCapabilities} from './platform.ts'

type Overrides=Pick<PlatformContext,'geometry'|'interaction'|'capabilities'>
export type Restrictions={
  density?:Density[]
  minTargetSize?:number
  minimumGeometry?:Record<string,number>
  capabilities?:Partial<PlatformCapabilities>
}
export interface ManifestProfile extends Overrides {
  id:string
  version:number
  core:number
  target:Platform
  adapter?:'alma'|'material3'|'apple-hig'
  extends?:{id:string;version:number}
  restrictions?:Restrictions
  source:string
  rationale?:string
}
export interface PlatformManifest {
  schemaVersion:1
  id:string
  profiles:ManifestProfile[]
}

function fields(v:unknown,keys:string[],path:string){
  if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Invalid '+path)
  for(const key of Object.keys(v))if(!keys.includes(key))throw Error('Unsupported '+path+'.'+key)
}
const identifier=(s:string)=>typeof s==='string'&&/^[a-zA-Z][\w-]*$/.test(s)&&!(s in Object.prototype)
const revision=(n:number)=>Number.isSafeInteger(n)&&n>0
const densities:Density[]=['compact','default','comfortable']

/** Fold packaged declarations onto the existing profile. Keep the saved product patch sparse. */
export function platformSettings(context:PlatformContext,core?:number,adapter?:string):{
  settings:PlatformContext;provenance:Record<string,string>;restrictions:Restrictions;profile?:ManifestProfile
}{
  const manifest=context.manifest
  const provenance:Record<string,string>={}
  const restrictions:Restrictions={}
  if(manifest===undefined)return {settings:context,provenance,restrictions}
  fields(manifest,['schemaVersion','id','profiles'],'manifest')
  if(manifest.schemaVersion!==1||!Array.isArray(manifest.profiles)||!identifier(manifest.id))throw Error('Invalid platform manifest')
  const entries=new Map<string,ManifestProfile>()
  const caps=['mouse','pen','touch','keyboard','dpad','rotary','assistive','hover']
  for(const item of manifest.profiles){
    fields(item,['id','version','core','target','adapter','extends','geometry','capabilities','interaction','restrictions','source','rationale'],'profile')
    if(!identifier(item.id)||entries.has(item.id)||!revision(item.version))throw Error('Invalid or duplicate profile '+item.id)
    if(!revision(item.core)||core!==undefined&&item.core!==core)throw Error('Incompatible Core for '+item.id)
    if(item.target!==context.name||item.adapter!==undefined&&(!['alma','material3','apple-hig'].includes(item.adapter)||adapter!==undefined&&adapter!==item.adapter))
      throw Error('Incompatible platform target or adapter '+item.id)
    if(typeof item.source!=='string'||!item.source.trim()||item.rationale!==undefined&&typeof item.rationale!=='string')throw Error('Invalid provenance '+item.id)
    if(item.extends!==undefined){
      fields(item.extends,['id','version'],'parent')
      if(!identifier(item.extends.id)||!revision(item.extends.version))throw Error('Invalid parent pin')
    }
    const limits=item.restrictions??{}
    fields(limits,['density','capabilities','minTargetSize','minimumGeometry'],'restrictions')
    for(const input of [limits.capabilities,item.capabilities])if(input!==undefined){
      fields(input,caps,'capabilities')
      if(Object.values(input).some(v=>typeof v!=='boolean'))throw Error('Invalid capability')
    }
    const allowed=limits.density
    if(allowed!==undefined&&(!Array.isArray(allowed)||!allowed.length||allowed.some(v=>!densities.includes(v))||new Set(allowed).size!==allowed.length))throw Error('Invalid density restriction')
    if(item.interaction!==undefined)fields(item.interaction,['minTargetSize'],'interaction')
    for(const size of [item.interaction?.minTargetSize,limits.minTargetSize])if(size!==undefined&&(!Number.isFinite(size)||size<=0))throw Error('Invalid minimum target')
    if(limits.minimumGeometry!==undefined){
      fields(limits.minimumGeometry,Object.keys(limits.minimumGeometry),'minimumGeometry')
      for(const [path,value] of Object.entries(limits.minimumGeometry))if(!Number.isFinite(value)||value<0)throw Error('Invalid minimum '+path)
    }
    entries.set(item.id,item)
  }
  const chain:ManifestProfile[]=[]
  let pin=manifest.id
  while(true){
    const row=entries.get(pin)
    if(!row)throw Error('Missing platform profile '+pin)
    if(chain.includes(row))throw Error('Platform parent cycle '+[...chain.map(r=>r.id),pin].join(' → '))
    chain.push(row)
    if(!row.extends)break
    pin=row.extends.id
    if(entries.get(pin)?.version!==row.extends.version)throw Error('Missing pinned parent '+pin)
  }
  if(chain.length!==entries.size)throw Error('Include only the selected profile and its ancestors')
  const settings:PlatformContext={name:context.name,geometry:{},capabilities:{},interaction:{}}
  function overlay(row:Overrides,owner:string){
    fields(row.capabilities??{},caps,'capabilities')
    fields(row.interaction??{},['minTargetSize'],'interaction')
    for(const key of Object.keys(row.capabilities??{}))provenance['capabilities.'+key]=owner
    Object.assign(settings.capabilities!,row.capabilities)
    if(row.interaction?.minTargetSize!==undefined){
      settings.interaction!.minTargetSize=row.interaction.minTargetSize
      provenance['interaction.minTargetSize']=owner
    }
    if(row.geometry===undefined)return
    fields(row.geometry,Object.keys(row.geometry),'geometry')
    for(const [path,patch] of Object.entries(row.geometry)){
      if(!/^component[.]default[.]archetypes[.][\w-]+(?:[.][\w-]+)+$/.test(path))throw Error('Invalid profile geometry '+path)
      fields(patch,['reference','density'],path)
      fields(patch.density??{},densities,path)
      const current=settings.geometry![path]??={}
      if(patch.reference!==undefined){
        current.reference=patch.reference
        delete current.density
        for(const d of densities)provenance[path+'.'+d]=owner
      }
      for(const d of densities)if(patch.density?.[d]!==undefined){
        (current.density??={})[d]=patch.density[d]
        provenance[path+'.'+d]=owner+'.density'
      }
    }
  }
  for(const item of chain.reverse()){
    overlay(item,item.id+'@'+item.version)
    const r=item.restrictions
    if(!r)continue
    if(r.density){
      restrictions.density=(restrictions.density??densities).filter(d=>r.density!.includes(d))
      if(!restrictions.density.length)throw Error('Conflicting density restrictions')
    }
    if(r.minTargetSize!==undefined)restrictions.minTargetSize=Math.max(restrictions.minTargetSize??0,r.minTargetSize)
    for(const [path,size] of Object.entries(r.minimumGeometry??{})){
      const limits=restrictions.minimumGeometry??=Object.create(null)
      limits[path]=Math.max(limits[path]??0,size)
    }
    for(const key of Object.keys(r.capabilities??{}) as (keyof PlatformCapabilities)[]){
      const required=restrictions.capabilities??={}
      if(required[key]!==undefined&&required[key]!==r.capabilities![key])throw Error('Conflicting capability '+key)
      required[key]=r.capabilities![key]
    }
  }
  overlay(context,'product')
  const profile=entries.get(manifest.id)!
  return {settings,provenance,restrictions,profile}
}
