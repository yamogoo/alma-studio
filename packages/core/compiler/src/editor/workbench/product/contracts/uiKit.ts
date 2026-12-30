import legacy from './compatibility/discovery.json'
import type {Catalog,CatalogEntry} from './model'

/** Pinned callers without discovery metadata retain the original vocabulary. */
export const functionalCategories=legacy.functionalCategories
export type FunctionalCategory=keyof typeof functionalCategories
export {componentId} from './model'

export function classifyComponents<K extends string>(categories:Record<K,string>){
  const classification=new Map<string,K>()
  for(const category of Object.keys(categories) as K[]){
    for(const name of categories[category].split(' ')){
      if(classification.has(name))throw Error('Duplicate functional category for '+name)
      classification.set(name,category)
    }
  }
  return (name:string)=>{
    const category=classification.get(name)
    if(!category)throw Error('Unclassified component '+name)
    return category
  }
}
export const categoryFor=classifyComponents(functionalCategories)

// A Field used as a control host and a Field used to compose form anatomy
// share one outlet. Its semantic purpose is selected by the authoring source.
export const fieldSlotContracts = {
  control: {id:'field.default.control', label:'Single control', min:0, max:1,
    accept:['input','button','textarea','switch','textInput']},
  structural: {id:'field.default.structural', label:'Structural field', min:0, max:null,
    accept:'outlet', purpose:'Compose labels, controls and supporting content in authored order'},
} as const
export type FieldSlotContractId = typeof fieldSlotContracts[keyof typeof fieldSlotContracts]['id']
export function fieldSlotContract(host:string,outlet:string,id?:FieldSlotContractId){
  if(host==='field' && outlet==='default')return Object.values(fieldSlotContracts).find(contract=>contract.id===id)
}

interface RecipeAnatomy {
  geometry:readonly string[]
  appearance:readonly string[]
  anatomy:readonly string[]
}
export interface ComponentStructure {
  presentation?:{category:string;recipe?:RecipeAnatomy}
  purpose:string
  dependencies:string[]
  inherits?:string
  capabilities:string[]
  relations:{kind:string;target:string}[]
}
const legacyRecipes:Readonly<Record<string,RecipeAnatomy>>=legacy.recipes
const states=new Set(['state','selected','disabled','invalid','success','warning','busy','loading','readonly','active','pressed','expanded','checked'])

/** Project the effective catalog, including its filtered axes, rather than caching a second inventory. */
export function componentContract(id:string,entry:CatalogEntry){
  const structure=entry.structure
  if(!structure||!structure.purpose.trim())throw Error('Missing component structure '+id)
  const presentation=structure.presentation
  const recipe=presentation?presentation.recipe:legacyRecipes[id.toLowerCase()]
  const facets=Object.keys(entry.axes).filter(key=>!states.has(key))
  const stateChannels=Object.keys(entry.axes).filter(key=>states.has(key))
  const slots=Object.keys(entry.outlets)
  const capabilities=new Set(structure.capabilities)
  if(slots.length)capabilities.add('composition')
  if(stateChannels.length)capabilities.add('state')
  if(entry.passesThemes)capabilities.add('theme provider')
  if(entry.themeDomains?.length)capabilities.add('theme consumer')
  for(const axis of Object.values(entry.axes))if(axis.capability)capabilities.add(axis.capability.id)
  return {id,name:entry.name,category:presentation?.category??categoryFor(entry.name),function:structure.purpose,
    archetype:[...new Set([...(recipe?.geometry??[]),...(recipe?.appearance??[])])],
    extends:structure.inherits?[structure.inherits]:[],
    anatomy:[...new Set(['root',...recipe?.anatomy??[],...slots])],slots,
    capabilities:[...capabilities].sort(),relations:[
      ...structure.relations,
      ...entry.themeDomains?.map(target=>({kind:'theme domain',target}))??[],
      ...recipe?.geometry.map(target=>({kind:'geometry owner',target}))??[],
      ...recipe?.appearance.map(target=>({kind:'appearance owner',target}))??[],
    ],
    dependencies:structure.dependencies,facets,stateChannels,
    constraints:{required:entry.required,outlets:entry.outlets,axes:entry.axes,
      ...(id==='field' && entry.outlets.default && {slotContracts:{default:Object.values(fieldSlotContracts)}})}}
}
export type UIKitContract=ReturnType<typeof componentContract>
export function matchComponent(row:UIKitContract,query:string,capability=''){
  if(capability&&!row.capabilities.includes(capability))return false
  const haystack=[row.name,row.function,row.category,...row.archetype,...row.capabilities].join(' ').toLowerCase()
  return query.toLowerCase().trim().split(/\s+/).every(word=>haystack.includes(word))
}

/** Check actual dependencies, never potential children of an open outlet. */
export function validateComponentGraph(rows:readonly Pick<UIKitContract,'id'|'extends'|'dependencies'>[]){
  const index=new Map(rows.map(row=>[row.id,row]))
  if(index.size!==rows.length)throw Error('Duplicate component identity')
  for(const edge of ['extends','dependencies'] as const){
    const complete=new Set<string>()
    function visit(id:string,trail:string[]){
      if(complete.has(id))return
      if(trail.includes(id))throw Error('Circular '+edge+' · '+[...trail,id].join(' → '))
      const row=index.get(id)
      if(!row)throw Error('Missing '+edge+' · '+id)
      for(const target of row[edge])visit(target,[...trail,id])
      complete.add(id)
    }
    for(const id of index.keys())visit(id,[])
  }
}
export function projectUIKit(catalog:Catalog){
  return Object.entries(catalog).map(([id,entry])=>componentContract(id,entry))
}
