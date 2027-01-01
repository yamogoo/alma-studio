import {validateTokenProviders,type TokenProvider} from './tokenProvider.js'
export type {TokenProvider} from './tokenProvider.js'
import {validateLibraries,type FunctionLibrary} from './functions.js'
import {validateProviders,type ColorScaleProvider} from './colorScaleProvider.js'
type Platform=typeof assetPack.platforms[number]
type Scope = 'core' | 'product'
export interface ModuleContract<Id extends string = string> {
  readonly label: string
  readonly platforms: readonly Platform[]
  readonly scopes: readonly Scope[]
  readonly capabilities: readonly ('image' | 'dataset' | 'material' | 'shape' | 'icon' | 'animation' | 'colorScaleProvider' | 'tokenProvider')[]
  readonly license?:{license:string;version:string;source:string;copyright:string}
  readonly requires: readonly Id[]
}

const assetPack = {
  platforms: ['web','desktop','mobile','hmi','android-material3','desktop-modern-ide'], scopes: ['core','product'],
  capabilities: ['image','dataset'], requires: [],
} as const

// Registration is declarative. No loaders or application callbacks run in Core.
export const moduleRegistry = {
  lucide:{...assetPack,label:'Lucide',capabilities:['icon'],license:{license:'ISC AND MIT',version:'1.94.0',source:'https://github.com/lucide-icons/lucide',copyright:'Lucide Icons and Contributors, Feather contributors'}},
  lucideAnimated:{...assetPack,label:'Lucide Animated',capabilities:['icon','animation'],requires:['lucide'],license:{license:'MIT',version:'c7324af9a2c391b3f9e99694ba6e2b9650603e44',source:'https://github.com/pqoqubbw/icons',copyright:'2024-2026 pqoqubbw'}},
  basicShapes:{...assetPack,label:'Basic shapes',capabilities:['shape']},
  technicalShapes:{...assetPack,label:'Technical shapes',capabilities:['shape']},
  expressiveShapes:{...assetPack,label:'Expressive shapes',capabilities:['shape']},
  pixelShapes:{...assetPack,label:'Pixel shapes',capabilities:['shape']},
  proceduralMaterials:{...assetPack,label:'Procedural Materials',capabilities:['material']},
  paperShaders: {...assetPack, label:'Paper Shaders', capabilities:['material']},
  userAvatars: {...assetPack, label:'User avatars'},
  cardImages: {...assetPack, label:'Card images'},
  cardBanners: {...assetPack, label:'Card banners'},
} as const satisfies Record<string,ModuleContract>
export type ModuleId = keyof typeof moduleRegistry
export type ModuleSettings = Partial<Record<ModuleId,boolean>>
export const moduleIds = Object.keys(moduleRegistry) as ModuleId[]

export function resolveModules<Id extends string>(
  registry: Readonly<Record<Id,ModuleContract<NoInfer<Id>>>>,
  platform: Platform, core: Partial<Record<NoInfer<Id>,boolean>> = {},
  product?: Partial<Record<NoInfer<Id>,boolean>>,
) {
  const ids = Object.keys(registry) as Id[]
  function check(values:Partial<Record<Id,boolean>>, scope:Scope) {
    if(!values || typeof values!=='object' || Array.isArray(values))throw Error('Expected modules object')
    for(const id of Object.keys(values) as Id[]){
      if(!Object.hasOwn(registry,id)||typeof values[id]!=='boolean')throw Error('Invalid modules.'+id)
      if(!registry[id].scopes.includes(scope))throw Error('Module unavailable in '+scope+': '+id)
    }
  }
  check(core,'core')
  if(product!==undefined)check(product,'product')
  const settings={...core,...product}
  const active=new Set<Id>()
  function visit(id:Id, chain:Id[]){
    if(active.has(id))return
    const path=[...chain,id]
    if(chain.includes(id))throw Error('Circular module dependency: '+path.join(' → '))
    if(!Object.hasOwn(registry,id)||settings[id]!==true)throw Error('Required module disabled: '+path.join(' → '))
    if(!registry[id].platforms.includes(platform))throw Error('Module unavailable on '+platform+': '+id)
    for(const required of registry[id].requires)visit(required,path)
    active.add(id)
  }
  for(const id of ids)if(settings[id])visit(id,[])
  return {settings,active:[...active]}
}

export type HostModules=ModuleSettings&{tokenProviders?:readonly TokenProvider[];functions?:readonly FunctionLibrary[];colorScaleProviders?:readonly ColorScaleProvider[]}
/** Executable modules are local capabilities. Only feature settings enter a project. */
export function moduleSettings(modules?:HostModules){
  if(modules===undefined)return
  // Rest destructuring would turn an empty list into valid empty settings.
  if(!modules||typeof modules!=='object'||Array.isArray(modules))throw Error('Expected modules object')
  const {colorScaleProviders,tokenProviders,functions,...flags}=modules
  if(Object.hasOwn(modules,'tokenProviders'))validateTokenProviders(tokenProviders!)
  if(Object.hasOwn(modules,'functions'))validateLibraries(functions!)
  if(Object.hasOwn(modules,'colorScaleProviders'))validateProviders(colorScaleProviders!)
  return flags
}
export function defineConfig<T extends {modules?:HostModules;platform?:{name:Platform}}>(input:T):T {
  resolveModules(moduleRegistry,input.platform?.name??'web',moduleSettings(input.modules))
  return input
}
