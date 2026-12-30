import {expect,it} from 'vitest'
import {initialize,applyConfiguration} from '../src'
import type {RecipeOverrides} from '../src/editor/recipeStyles'

it('substitutes just one linked field and resets against the latest unlocked version',()=>{
 const {config}=initialize({revision:52})
 const patch=(source:string):RecipeOverrides=>({version:1,appearances:{light:{'example.Card':[
   {when:{rule:'hover'},set:{description:{color:{token:'theme/default/'+source}}}}
 ]}}})
 const base=config.components.recipeOverrides=patch('a')
 const local=patch('b')
 const after=applyConfiguration(config,{recipeOverrides:local})
 expect(after.components.recipeOverrides).toEqual(local)
 expect(config.components.recipeOverrides).toEqual(patch('a'))
 config.components.recipeOverrides=patch('c')
 expect(applyConfiguration(config,{}).components.recipeOverrides).toEqual(patch('c'))
 const rule=base.appearances.light['example.Card'][0]
 config.components.recipeOverrides=base
 rule.locked=true
 expect(()=>applyConfiguration(config,{recipeOverrides:local})).toThrow('locked')
 delete rule.locked
 rule.when.rule='default'
 expect(()=>applyConfiguration(config,{recipeOverrides:local})).toThrow('Missing')
})
