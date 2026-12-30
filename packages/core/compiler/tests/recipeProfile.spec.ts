import {it,expect} from 'vitest'
import {initialize} from '../src'
import {projectPalettes,projectCss} from '../src/editor/projectPaint'
import {initialInteraction} from '../src/editor/projectInteraction'
import {selectRecipeStyles,validateRecipeBindings} from '../src/editor/recipeStyles'
import {configuredRecipe} from '../src/editor/componentRecipes'
import {RECIPES} from '../src/editor/tokenArchitecture'

it('resolves the interactive palette in the selected revision without adding a disabled facet',()=>{
  const current=initialize({}).config
  const interaction=initialInteraction(current)
  expect(projectCss(interaction,undefined,'alma',current.themes.revision)).not.toContain('data-prominence')
  expect(projectPalettes(current,['light']).light['default-background']).toMatch(/^rgb/)
},30000)
it('traces the winning sparse declarations and rejects writes across locks',()=>{
  const config=initialize({}).config
  const {styles}=configuredRecipe(config,RECIPES.find(r=>r.id==='Select')!)
  const rule={when:{size:'md'},set:{trigger:{paddingInlineStart:{token:'spacing/2'}}},locked:true as const}
  const overrides={version:1 as const,appearances:{light:{Select:[rule]}}}
  validateRecipeBindings(overrides)
  let source
  const effective=selectRecipeStyles({...styles,compoundVariants:[...styles.compoundVariants,rule]},{size:'md'},[],(part,key,_,slots)=>{
    if(part==='trigger'&&key==='paddingInlineStart')source=slots
  })
  expect(source).toBe(rule.set)
  expect(effective.trigger.paddingInlineStart).toEqual({token:'spacing/2'})
  overrides.appearances.light.Select.push(rule)
  expect(()=>validateRecipeBindings(overrides)).toThrow('Locked property')
},30000)

it('validates authored selectors and checks resolved recipe colors in the accessibility report',async()=>{
  const {buildTheme}=await import('../src')
  const config=initialize({}).config
  const ink={token:'theme/default/archetypes/text/primary/foreground'}
  const rule={when:{size:'md'},set:{root:{color:ink,background:ink}}}
  config.components.recipeOverrides={version:1,appearances:{light:{Button:[rule]}}}
  const result=buildTheme(config,'light')
  expect(result.contrast.some(pair=>pair.id.startsWith('recipe|Button|')&&pair.status==='fail')).toBe(true)
  rule.when.size='unreachable'
  expect(()=>buildTheme(config,'light')).toThrow(/Unreachable selector/)
},60000)
