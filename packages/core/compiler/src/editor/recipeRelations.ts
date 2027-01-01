import type {RecipeDefinition} from './tokenArchitecture'
import {selectRecipeStyles,orderedPatches,type RecipeRule,type Selection,type SlotStyles,type StyleValue} from './recipeStyles'
import type {ComponentRecipeDocument} from './componentRecipes'
import {propertyKind} from '@alma-tokens/tokens/recipe-token-kinds'

export function styleSources(value:StyleValue):string[]{
 if(typeof value!=='object')return []
 if('token' in value)return [value.token]
 return 'args' in value?value.args.flatMap(styleSources):[]
}

type Endpoint={part:string;edge:'inline-start'|'inline-end'}
export interface InlineSpacing {
 axis:'inline'
 from:Endpoint
 to:Endpoint
}
export interface RecipeRelation {
 id:string
 owner:{recipe:string;component:string}
 target:{part:string;property:string}
 kind:'binding'|'spacing'
 type:string
 origin:string
 when:Selection
 appearance?:string
 condition?:RecipeRule['condition']
 sources:string[]
 declaration?:StyleValue
 field?:string
 spacing?:InlineSpacing
}

// Only rows with a declared inline layout. A gap joins adjacent present children.
// Edges stay logical. The layout adapter owns physical order and writing mode.
export function inlineSpacing(recipe:RecipeDefinition,part:string,property:string,present:readonly string[]){
 const children=recipe.id==='Button'&&part==='root'?['leading','label','trailing']:
  recipe.id==='Input'&&part==='root'?['leading','input','clear','stepper','trailing']:
  recipe.id==='Select'&&part==='item'?['leading','itemLabel','meta','trailing']:undefined
 if(!children||!['gap','paddingInlineStart','paddingInlineEnd'].includes(property))return []
 const registered=(id:string)=>recipe.slots.includes(id)&&recipe.anatomy.includes(id)
 if(!registered(part)||present.some(id=>!registered(id)))throw Error('Missing anatomy in '+recipe.id)
 const visible=children.filter(id=>present.includes(id))
 if(!visible.length)return []
 const between=(from:string,to:string):InlineSpacing=>({axis:'inline',
   from:{part:from,edge:from===part?'inline-start':'inline-end'},
   to:{part:to,edge:to===part?'inline-end':'inline-start'}})
 if(property==='paddingInlineStart')return [between(part,visible[0])]
 if(property==='paddingInlineEnd')return [between(visible.at(-1)!,part)]
 return visible.slice(1).map((child,i)=>between(visible[i],child))
}

export function assertSpacing(recipe:RecipeDefinition,part:string,property:string,present:readonly string[],spacing:InlineSpacing){
 const equal=(a:Endpoint,b:Endpoint)=>a.part===b?.part&&a.edge===b?.edge
 if(spacing.axis!=='inline'||!inlineSpacing(recipe,part,property,present).some(s=>equal(s.from,spacing.from)&&equal(s.to,spacing.to)))
  throw Error('Unsupported or out-of-scope spacing '+recipe.id+'.'+part+'.'+property)
}

/** A read projection over the existing recipe document, including sparse overrides.
 * The source token and its value do not participate in target identity. */
export function recipeRelations(recipe:RecipeDefinition,overrides?:ComponentRecipeDocument['recipeOverrides'],present=recipe.slots,
 inspect?:{effective?:{selection:Selection;appearance:string;active?:string[]}}){
 const selected=inspect?.effective
 const winners=new Map<string,SlotStyles>()
 if(selected){
   const rules=overrides?.appearances[selected.appearance]?.[recipe.id]??[]
   selectRecipeStyles({...recipe.styles,compoundVariants:[...recipe.styles.compoundVariants,...orderedPatches(rules)]},
    selected.selection,selected.active,(part,key,_when,source)=>winners.set(part+'.'+key,source))
 }
 const rows:RecipeRelation[]=[]
 const component=('contract' in recipe&&(recipe.contract as {id?:string})?.id)||recipe.id
 const owner={recipe:recipe.id,component}
 const styles=recipe.styles
 function add(origin:string,set:SlotStyles,when:Selection,rule?:RecipeRule,appearance?:string){
  const selector=Object.entries(when).sort(([a],[b])=>a<b?-1:a>b?1:0)
  for(const [part,props] of Object.entries(set))for(const [property,value] of Object.entries(props)){
   if(selected&&winners.get(part+'.'+property)!==set)continue
   const sources=[...new Set(styleSources(value))]
   const type=propertyKind(property)
   if(!sources.length&&(!type||!appearance))continue
   const target={part,property}
   const edges=inlineSpacing(recipe,part,property,present)
   for(const spacing of edges.length?edges:[undefined]){
    const id=JSON.stringify([component,recipe.id,origin,appearance,rule?.id??selector,part,property,spacing?.from.part,spacing?.to.part])
    rows.push({id,owner,target,...inspect&&{declaration:value},kind:spacing?'spacing':'binding',type:type??'field',origin,when,
     ...appearance&&{appearance},...rule?.condition&&{condition:rule.condition},sources,
     ...typeof value==='object'&&'field' in value&&value.field&&{field:value.field},...spacing&&{spacing}})
   }
  }
 }
 add('base',styles.base,{})
 for(const [size,set] of Object.entries(styles.size))add('size',set,{size})
 for(const [axis,options] of Object.entries(styles.variants))for(const [key,set] of Object.entries(options))add('variant',set,{[axis]:key})
 for(const [state,set] of Object.entries(styles.states))add('state',set,{state})
 for(const rule of styles.compoundVariants)add('compound',rule.set,rule.when,rule)
 for(const [appearance,entries] of Object.entries(overrides?.appearances??{}))
  for(const rule of orderedPatches(entries[recipe.id]??[]))add('override',rule.set,rule.when,rule,appearance)
 return rows
}
export function documentRelations(doc?:ComponentRecipeDocument){
 return doc?.recipes.flatMap(recipe=>recipeRelations(recipe,doc.recipeOverrides))??[]
}

import {paintFields,layerSource} from './recipeStyles'
import {gradientVariant} from '@alma-tokens/tokens/backgrounds'
import type {Registry} from './dtcg/types'

/** Keep preset IDs in the library namespace, separate from public token IDs. */
export function paintRelations(registry:Registry){
 const links=[]
 for(const [appearance,rows] of Object.entries(registry.recipeOverrides?.appearances??{})){
  for(const {when,paint} of rows.Button??[]){
   if(!paint)continue
   for(const layer of paint.layers){
    const source=layerSource(layer.source)
    const preset=layer.source.kind==='gradient'?registry.backgrounds?.gradients?.[layer.source.presetId]:undefined
    const images=preset&&(gradientVariant(preset,when.state)?.layers??preset.layers)
    const stops=images?.flatMap(image=>image.stops.map(stop=>'colors/roles/'+stop.color))??[]
    const property=paintFields[paint.channel]
    links.push({id:JSON.stringify(['Button',appearance,Object.entries(when).sort(),property,layer.id]),
      appearance,when,property,layer,source,preset,stops:[...new Set(stops)]})
   }
  }
 }
 return links
}
