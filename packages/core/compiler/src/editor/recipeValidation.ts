import {assertCurrentCore,latestCoreRevision} from '@alma-tokens/tokens/recipe-facets'
import {metricSource,isDerived,recipeLength} from './recipeLength'
import {geometryResolver,type ComponentToken} from './tokenArchitecture'
import {platformSettings} from '@alma-tokens/core-tokens/product'
import {CARD_DENSITIES} from './cardGeometry'
import type {FoundationToken,TypographyRow} from './domain'
import type {ThemeBuilderConfig} from './domain'
import type {ComponentRecipeRecord} from './componentRecipes'
import {orderedPatches,planExceptions,selectRecipeStyles,validateRecipeBindings,type StyleValue,type Selection} from './recipeStyles'
import type {ContrastPair} from './contrast'
import {propertyKind} from '@alma-tokens/tokens/recipe-token-kinds'

function reference(value?:StyleValue){
  return typeof value==='object'&&'token' in value?value.token:undefined
}

/** Inspect only changed recipes. A wildcard is checked against affected sparse
 * paint selectors, without creating a cartesian product of unrelated facets. */
export function validateRecipeRules(config:ThemeBuilderConfig,appearance:string,recipes:ComponentRecipeRecord[],tokens:Set<string>,
 metrics?:{components:ComponentToken[];foundations:FoundationToken[];typography:TypographyRow[]}){
  let geometry:ReturnType<typeof geometryResolver>|undefined
  const overrides=config.components.recipeOverrides
  const entries=overrides?.appearances[appearance]
  const pairs=new Map<string,ContrastPair>()
  if(!entries)return config.themes.contrast
  validateRecipeBindings(overrides)
  for(const [id,rules] of Object.entries(entries)){
    // Adapter identities are checked against trusted declarations at that boundary.
    if(id.includes('.'))continue
    const recipe=recipes.find(r=>r.id===id)
    if(!recipe)throw Error('Missing component recipe '+id)
    const styles=recipe.styles
    const axes:Record<string,object>={size:styles.size,...styles.variants,state:styles.states}
    const written=new Set<string>()
    const affected=new Map<string,Selection>()
    const plan=planExceptions(styles,rules)
    for(const {when,set,condition,id:ruleId} of rules){
      const selector=ruleId??JSON.stringify(Object.entries(when).sort())
      for(const [axis,choice] of Object.entries(when)){
        if(!Object.hasOwn(axes[axis]??{},choice))throw Error('Unreachable selector '+id+'.'+axis+'.'+choice)
      }
      for(const [slot,properties] of Object.entries(set)){
        if(!recipe.slots.includes(slot))throw Error('Unknown override slot '+slot)
        for(const [property,value] of Object.entries(properties)){
          const relativeMinimum=slot==='root'&&property==='minWidth'&&Object.values(styles.size).some(slots=>slots.root?.height)
          if(!relativeMinimum&&(condition||config.themes.revision?.version===latestCoreRevision) && ![styles.base,...Object.values(styles.size),...Object.values(styles.states),
            ...Object.values(styles.variants).flatMap(Object.values),...styles.compoundVariants.map(rule=>rule.set)]
            .some(slots=>Object.hasOwn(slots[slot]??{},property)))throw Error('Unavailable recipe property '+id+'.'+slot+'.'+property)
          const key=[id,slot,property,selector].join('.')
          if(config.themes.revision&&written.has(key))throw Error('Conflicting rule '+key)
          written.add(key)
          if(isDerived(value)){
            assertCurrentCore(config)
            if(!metrics)throw Error('Missing context for relative geometry')
            geometry??=geometryResolver(metrics.components,metrics.foundations)
            const restrictions=config.platform.enabled!==false&&config.platform.context?platformSettings(config.platform.context).restrictions:undefined
            for(const density of restrictions?.density??CARD_DENSITIES){
              if(when.density&&when.density!==density)continue
              const read=(path:string)=>metricSource(path,metrics.typography,id=>geometry!(id,density))
              try{
                const result=recipeLength(value,read,property)
                for(const [size,slots] of Object.entries(styles.size)){
                  if(when.size&&when.size!==size)continue
                  const target=reference(slots[slot]?.[property])
                  const floor=target&&restrictions?.minimumGeometry?.[target.replaceAll('/','.')]
                  if(typeof floor==='number'&&result.value<floor)throw Error('Mandatory geometry minimum '+floor)
                }
              }catch(error){throw Error([key,appearance,density,error].join(' · '))}
            }
          }
          const path=reference(value)
          if(config.themes.revision&&path?.endsWith('/borderSeparator')&&
             (!['SplitButton','ButtonGroup'].includes(id)||slot!=='separator'||property!=='background'))
            throw Error('ControlSurface separator requires a compound control divider binding')
          if(config.themes.revision&&path&&/\/border(Low|Medium|High)$/.test(path)&&
             (!recipe.contract?.border||!['borderColor','strokeColor'].includes(property)))
            throw Error('Invalid border channel binding '+key)
          if(path&&!tokens.has(path))throw Error('Missing recipe dependency '+path+' in '+id)
          if(propertyKind(property)==='color')affected.set(selector,when)
        }
      }
    }
    const effective={...styles,compoundVariants:[...styles.compoundVariants,...orderedPatches(rules)]}
    if(!affected.size)continue
    const check=(selection:Selection,active:string[]=[])=>{
      const parts=selectRecipeStyles(effective,selection,active)
      for(const [name,part] of Object.entries(parts)){
        const background=reference(part.backgroundColor??part.background??parts.root?.backgroundColor??parts.root?.background)
        const foreground=reference(part.color)
        const border=reference(part.borderColor??part.strokeColor)
        if(background&&border&&/\/border(Low|Medium|High)$/.test(border)){
          const key=['recipe',id,name,border,background,selection.state].join('|')
          pairs.set(key,{id:key,foreground:border,background,kind:'nonText',inactive:selection.state==='disabled'||active.includes('disabled')})
        }
        if(!foreground||!background)continue
        const inactive=selection.state==='disabled'||active.includes('disabled')
        const key=['recipe',id,name,foreground,background,inactive?'disabled':'active'].join('|')
        pairs.set(key,{id:key,foreground,background,kind:'text',inactive})
      }
    }
    for(const [selector,when] of affected){
      if(plan.ordered.some(rule=>rule.id===selector)){
        for(const flags of plan.snapshots)check(when,[...flags])
      }
      check(when)
      for(const state of when.state?[]:styles.statePriority)check({...when,state})
      for(const condition of styles.compoundVariants){
        if(Object.entries(condition.when).every(([axis,value])=>!when[axis]||when[axis]===value))
          check({...when,...condition.when})
      }
    }
  }
  const contrast=config.themes.contrast
  return pairs.size?{pairs:[...contrast?.pairs??[],...pairs.values()],backdrops:contrast?.backdrops??{}}:contrast
}
