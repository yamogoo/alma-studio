import {expect, it} from 'vitest'
import {compileRecipe} from '@alma-tokens/tokens/recipe-css'
import {resolveProduct} from '@alma-tokens/core-tokens/product'
import {buildTheme, emptyProduct, initialize, productRules, readRegistry} from '../src'
import {componentStyles} from '../src/editor/componentStyles'
import {appliedField,feedbackStatuses,type AppliedGroup} from '../src/editor/validationPattern'
import {configuredRecipe} from '../src/editor/componentRecipes'
import {RECIPES} from '../src/editor/tokenArchitecture'
import {generateDtcgSystemDocument} from '../src/editor/dtcgExport'
import {importTokenDocument} from '../src'
import {recipeDependencyIds} from '../src/editor/dtcg/recipes'
import {tokenClosure} from '../src/editor/dtcg/tokenClosure'
import {planExceptions, projectStyles, selectRecipeStyles, validateRecipeBindings,
  type RecipeCondition, type RecipeRule, type RecipeStyles} from '../src/editor/recipeStyles'

const flag = (key:string,value=true):RecipeCondition => ({equals:[key,value]})
const all = (...terms:RecipeCondition[]):RecipeCondition => ({all:terms})
const rule = (id:string,condition:RecipeCondition,color:string):RecipeRule =>
  ({id,condition,when:{},set:{root:{color}}})
const button = componentStyles('Button')
const withRules = (...rules:RecipeRule[]):RecipeStyles =>
  ({...button,compoundVariants:[...button.compoundVariants,...rules]})
const broad = rule('hover',flag('hover'),'red')
const narrow = rule('joint',all(flag('selected'),flag('hover')),'blue')
const selected = rule('choice',flag('selected'),'green')
const css = (styles:RecipeStyles) => compileRecipe({id:'Button',styles},{prefix:'test', resolve:()=> 'var(--token)'})

it('resolves sparse exceptions by implication and traces the masked and winning writes',()=>{
  const flags=['selected','hover','focusVisible']
  for(const rules of [[broad,narrow],[narrow,broad]]){
    const trace:string[]=[]
    const result=selectRecipeStyles(withRules(...rules),{},flags,(slot,key,_,__,source)=>{
      if(slot==='root'&&key==='color'&&source?.id)trace.push(source.id)
    })
    expect(result.root.color).toBe('blue')
    expect(result.root.outlineColor).toBeDefined()
    expect(trace).toEqual(['hover','joint'])
    expect(selectRecipeStyles(withRules(broad),{},flags).root.color).toBe('red')
  }
  expect(css(withRules(broad,narrow))).toBe(css(withRules(narrow,broad)))
  expect(projectStyles(withRules(narrow),ref=>ref).compoundVariants.at(-1)).toEqual(narrow)
})

it('diagnoses ambiguous intersections with a witness, including disjunction and negation',()=>{
  const pressure=rule('pointer',{any:[flag('hover'),flag('pressed')]},'red')
  const toggle=rule('toggle',{not:flag('selected',false)},'blue')
  expect(()=>planExceptions(withRules(pressure,toggle))).toThrow(/pointer.*toggle.*root.color.*selected.*true/)
  expect(()=>css(withRules(broad,selected))).toThrow(/root.color/)
  expect(()=>planExceptions(withRules(broad,selected,narrow))).not.toThrow()
  expect(selectRecipeStyles(withRules(selected,narrow,broad),{},['hover','selected']).root.color).toBe('blue')
  expect(()=>planExceptions(withRules(broad,{...selected,set:broad.set}))).not.toThrow()
  const md={...narrow,when:{size:'md'}}
  expect(()=>planExceptions(withRules(broad,selected,md))).toThrow(/specific exception/)
  expect(selectRecipeStyles(withRules(md,{...narrow,id:'other',set:broad.set}),{size:'md'},['selected','hover']).root.color).toBe('blue')
})

it('distinguishes false, absence, impossible states and unavailable predicates',()=>{
  const plain=rule('plain',all(flag('hover'),flag('selected',false)),'gray')
  expect(selectRecipeStyles(withRules(plain,broad),{},['hover']).root.color).toBe('gray')
  expect(selectRecipeStyles(withRules(plain,broad),{},['hover','selected']).root.color).toBe('red')
  for(const invalid of [flag('checked'),flag('selected-hover'),all(flag('pressed'),flag('disabled')),
    all(flag('focusVisible'),flag('focused',false)),{any:[]},{equals:['pressed','false']} as unknown as RecipeCondition]){
    expect(()=>planExceptions(withRules(rule('bad',invalid,'red')))).toThrow()
  }
  const locked={...broad,locked:true as const}
  expect(()=>planExceptions(withRules(narrow,locked))).toThrow(/Locked property/)
  expect(()=>planExceptions(withRules(locked,rule('rest',flag('hover',false),'blue')))).not.toThrow()
  expect(()=>planExceptions(withRules(broad,broad))).toThrow(/duplicate/)
  expect(()=>planExceptions(withRules({...broad,when:{validation:'invalid'}}))).toThrow(/facet/)
})

it('masks stale pointer feedback without losing choices, disclosure, focus or intentional zero',()=>{
  const fixture:RecipeStyles={defaults:{state:'default'},size:{},base:{root:{opacity:1}},variants:{expanded:{true:{indicator:{rotate:'90deg'}}}},
    states:{checked:{handle:{translateX:12}},hover:{track:{opacity:0.7}},pressed:{track:{opacity:0.4}},focused:{root:{outlineWidth:2}},disabled:{root:{opacity:0}}},
    statePriority:['default','checked','hover','pressed','focused','disabled'],
    compoundVariants:[{id:'checked',when:{},condition:all(flag('checked'),flag('disabled')),set:{track:{background:'transparent'}}}]}
  const choice=['checked','hover','pressed','focusVisible']
  expect(selectRecipeStyles(fixture,{},choice).track.opacity).toBe(0.4)
  expect(selectRecipeStyles(fixture,{expanded:'true'},[...choice,'disabled'])).toEqual({
    root:{opacity:0,outlineWidth:2},indicator:{rotate:'90deg'},handle:{translateX:12},track:{background:'transparent'}})
  expect(selectRecipeStyles(fixture,{},['checked','hover']).handle.translateX).toBe(12)
  expect(selectRecipeStyles(fixture,{},['selected']).handle).toBeUndefined()
})

it('rejects invalid placeholder sources, legacy envelopes and writes through locks',()=>{
  const source={token:'theme/default/archetypes/inputSurface/intent/neutral/treatment/solid/state/default/border'}
  const patch={...broad,set:{placeholder:{color:source}}}
  expect(()=>validateRecipeBindings({version:2,appearances:{light:{Input:[patch]}}})).toThrow(/placeholder foreground/)
  expect(()=>validateRecipeBindings({version:1,appearances:{light:{Input:[patch]}}})).toThrow(/version 2/)
  const color={token:'theme/default/archetypes/text/primary/foreground'}
  const locked={when:{},locked:true as const,set:{root:{color}}}
  expect(()=>validateRecipeBindings({version:2,appearances:{light:{Button:[{...broad,set:locked.set},locked]}}})).toThrow(/Locked/)
})

it('retains the exception in ProductDS and evaluates the same transient snapshot without editing the project',()=>{
  const {config}=initialize({revision:53})
  const registry=readRegistry(config,'oklch',{appearanceIds:['light']})
  const styles=registry.componentRecipes!.find(row=>row.id==='Button')!.styles
  const color=selectRecipeStyles(styles,{},['disabled']).root.color
  const patch={...narrow,set:{root:{color}}}
  config.components.recipeOverrides={version:2,appearances:{light:{Button:[patch]}}}
  const original=JSON.stringify(config)
  const data=productRules(config,buildTheme(config,'light').generated,emptyProduct())
  expect(data.version).toBe(3)
  const run=(flags:string[])=>resolveProduct(data,{viewport:800,appearance:'light'},true,{Button:flags}).components.Button
  expect(run(['hover']).exceptions).toEqual([])
  expect(run(['hover','selected']).exceptions).toEqual(['joint'])
  expect(run(['hover','selected']).paint['root.color']).toEqual((color as {token:string}).token)
  expect(run(['hover','disabled','selected']).exceptions).toEqual([])
  expect(JSON.stringify(config)).toBe(original)
},90000)


it('compiles only assigned Classic destinations and retains independent content, focus, validation and intent',()=>{
  const {config}=initialize({revision:53})
  const input=config.themes.revision!.input!
  input.intents={debug:'info',error:'danger'}
  const field=()=>configuredRecipe(config,RECIPES.find(row=>row.id==='Input')!).styles
  const original=field()
  const focused=['focused','focusVisible']
  const choice={treatment:'outline',intent:'debug'}
  const base=selectRecipeStyles(original,choice,focused)
  const invalid=selectRecipeStyles(original,{...choice,validation:'invalid'},focused)
  expect(invalid.root.outlineColor).toBeDefined()
  expect(invalid.root.borderColor).not.toEqual(base.root.borderColor)
  expect(invalid.root.background).toEqual(base.root.background)
  expect(invalid.input).toEqual(base.input)
  expect(invalid.placeholder).toEqual(base.placeholder)
  expect(invalid.stepButton).toEqual(base.stepButton)
  const valid=selectRecipeStyles(original,{...choice,intent:'error'},focused)
  expect(valid.root.borderColor).toMatchObject({token:expect.stringContaining('/intent/error/')})
  const paint={light:'danger/600',dark:'danger/300',opacityRef:'opacity/0'}
  for(const [intent,treatment,group] of [
    ['neutral','outline',{fill:{source:'shared'},value:{source:'shared'},boundary:{source:'shared'}}],
    ['inverse','solid',{fill:{source:'shared'},value:{source:'local',local:{default:paint}},boundary:{source:'shared',overrides:{hover:paint}}}],
    ['debug','solid',{fill:{source:'local',local:{default:paint}},value:{source:'shared'},boundary:{source:'fill'}}],
    ['debug','outline',{boundary:{source:'local',local:{default:paint}}}],
  ] as [string,string,AppliedGroup][]){
    const facets={intent,treatment}
    input.assignments={[intent]:{[treatment]:Object.fromEntries(feedbackStatuses.map(status=>[status,group]))}}
    const styles=field()
    for(const status of feedbackStatuses){
      const selection={...facets,validation:status==='error'?'invalid':status}
      for(const state of ['hover','pressed','focused','disabled'] as const){
        const flags=state==='focused'?[...focused,'readOnly']:state==='hover'?['hover']:['hover','pressed',state]
        const inherited=selectRecipeStyles(styles,facets,flags)
        const parts=selectRecipeStyles(styles,selection,flags)
        for(const [part,slot,key] of [['fill','root','background'],['value','input','color'],['boundary','root','borderColor'],['message','message','color']] as const){
          const {id}=appliedField(config,intent,treatment,status,part,state)
          expect(parts[slot][key]).toEqual(id?{token:id}:inherited[slot][key])
        }
        expect(parts.placeholder).toEqual(inherited.placeholder)
        expect(parts.stepButton).toEqual(inherited.stepButton)
        if(state==='focused')expect(parts.root.outlineColor).toBeDefined()
        expect(selectRecipeStyles(styles,{...selection,validation:'none'},flags)).toEqual(inherited)
      }
    }
    delete input.assignments
    expect(selectRecipeStyles(field(),facets,focused)).toEqual(selectRecipeStyles(original,facets,focused))
  }
},90000)


it('round trips predicates as editable metadata with inactive dependencies scoped to the owning recipe',()=>{
  const {config}=initialize({revision:53})
  const ref='theme/default/archetypes/text/secondary/foreground'
  const exception={...narrow,set:{root:{color:{token:ref}}}}
  const registry=readRegistry(config,'oklch',{appearanceIds:['light']})
  const options={prefix:'alma'}
  const ids=(name:string)=>{
    const selected={...registry,componentRecipes:registry.componentRecipes!.filter(row=>row.id===name)}
    return recipeDependencyIds(selected,options,registry.tokens)
  }
  const inputIds=ids('Input')
  const before=ids('Button')
  expect(before).not.toContain(ref)
  config.components.recipeOverrides={version:2,appearances:{light:{Button:[exception]}}}
  registry.recipeOverrides=config.components.recipeOverrides
  expect(ids('Button').filter(id=>!before.includes(id))).toEqual([ref])
  expect(ids('Input')).toEqual(inputIds)
  expect(tokenClosure(registry,{...options,layers:[]},ids('Button')).some(row=>row.metadata.id===ref)).toBe(true)
  const archive=generateDtcgSystemDocument(config,{appearanceIds:['light']})
  const raw=JSON.stringify(archive)
  expect(raw).toContain('#/$defs/recipe0')
  expect(importTokenDocument(raw).components.recipeOverrides).toEqual(config.components.recipeOverrides)
  exception.set.root.color.token=ref+'/missing'
  expect(()=>readRegistry(config,'oklch',{appearanceIds:['light']})).toThrow(/Missing recipe dependency|Unresolved|Unknown/)
},120000)
