import {expect,it} from 'vitest'
import {defineTheme,type ChannelLayer} from '@alma-tokens/core-tokens/theme'
import {initialize,readRegistry,webFiles,paintRelations} from '../src'
import {backgroundUses} from '../src/editor/backgroundLayers'
import {componentSheets,fullSystem} from '../src/editor/dtcg/recipeCss'
import {recipeDependencyIds} from '../src/editor/dtcg/recipes'
import {reviewTheme} from '../src/editor/themeDeclaration'
import {validateRecipeBindings,type RecipeRule} from '../src/editor/recipeStyles'
import {editableGradients} from '../src/editor/gradientRegistry'
import {makeLayer} from '../src/editor/gradientSurface'

const when={intent:'action',treatment:'solid',state:'hover'}
const base:ChannelLayer={id:'base',source:{kind:'base'}}
const wash:ChannelLayer={id:'wash',source:{kind:'gradient',presetId:'gradient-gray'}}
const color:ChannelLayer={id:'action',opacityRef:'opacity/40',source:{kind:'color',token:'theme/default/archetypes/controlSurface/intent/action/treatment/solid/state/default/background'}}
function rules(layers:ChannelLayer[]):RecipeRule[]{
 return [{when,set:{},paint:{channel:'background',layers}}]
}
function project(){
 const {config}=initialize({revision:53})
 editableGradients(config.themes)['gradient-gray']={name:'Gradient Gray',layers:[makeLayer(['neutral/100','neutral/700'])]}
 return config
}

it('keeps the scalar, markup contract, IDs and unaffected sheets stable, including final removal',()=>{
 const config=project()
 const registry=readRegistry(config)
 const cache=new Map()
 const button=()=>componentSheets(registry,{prefix:'alma'},cache,'preview',false).find(r=>r.id==='Button')!
 const before=button()
 registry.recipeOverrides={version:1,appearances:{light:{Button:rules([wash,base])}}}
 const next=button()
 expect(next.css).toBe(before.css)
 expect(next.overrides).toContain('background-image:var(--alma-gradient-gradient-gray)')
 expect(next.overrides).toContain('background-color:var(--alma-button-bg, var(--alma-color-controlsurface-action-solid-hover-bg))')
 expect(next.overrides).not.toMatch(/--[\w-]+:/)
 expect(next.overrides).not.toContain('data-theme="dark"')
 const scoped=()=>webFiles(registry,{prefix:'alma'},{...fullSystem,selected:['Button']})['alma.css']
 const first=scoped()
 expect(first).toContain('background-image:linear-gradient(90deg, var(--alma-color-role-neutral-100)')
 expect(first).not.toContain('--alma-gradient-gradient-gray:')
 registry.backgrounds!.gradients!['gradient-gray'].name='Rename'
 expect(scoped()).toBe(first)
 registry.backgrounds!.gradients!['gradient-gray'].layers[0].angle=20
 expect(scoped()).not.toBe(first)
 registry.recipeOverrides=undefined
 expect(button()).toEqual(before)
},120000)

it('round trips typed source and tracks visible and hidden references separately',()=>{
 const parent=project()
 const source=defineTheme({recipes:{button:[{appearance:'light',when,channel:'background',layers:[color,wash,base]}]}})
 const {config,changed,buttonChanged,css}=reviewTheme(parent,source)
 expect(changed).toEqual([])
 expect(buttonChanged).toBe(true)
 expect(css).toContain('var(--alma-gradient-gradient-gray)')
 expect(parent.components.recipeOverrides).toBeUndefined()
 expect(backgroundUses(config,'gradient','gradient-gray')).toHaveLength(1)
 const r=readRegistry(JSON.parse(JSON.stringify(config)))
 const out=componentSheets(r,{prefix:'alma'}).find(s=>s.id==='Button')!.overrides
 expect(out).toMatch(/background-image:linear-gradient\(color-mix.*--alma-opacity-alpha-40.*var\(--alma-gradient-gradient-gray\)/)
 expect(paintRelations(r).find(row=>row.source?.endsWith('/gradient-gray'))?.stops).toContain('colors/roles/neutral/700')
 const deps=()=>recipeDependencyIds(r,{prefix:'alma'},r.tokens)
 const layers=r.recipeOverrides!.appearances.light.Button[0].paint!.layers
 expect(deps()).toContain('colors/roles/neutral/700')
 layers[1].hidden=true
 expect(deps()).not.toContain('colors/roles/neutral/700')
 expect(paintRelations(r).find(row=>row.layer.id==='wash')?.layer.hidden).toBe(true)
 delete r.backgrounds!.gradients!['gradient-gray']
 expect(()=>componentSheets(r,{prefix:'alma'})).toThrow(/hover.background.wash.*gradient-gray/)
},120000)

it('rejects payloads, duplicate IDs, hidden bases, wrong channels and absent references',()=>{
 const check=(layers:ChannelLayer[],channel='background')=>{
   const Button=rules(layers)
   Object.assign(Button[0].paint!,{channel})
   return ()=>validateRecipeBindings({version:1,appearances:{light:{Button}}})
 }
 expect(check([base,wash,wash])).toThrow(/duplicate/)
 expect(check([{...base,hidden:true}])).toThrow(/base/)
 expect(check([wash])).toThrow(/base/)
 expect(check([base,wash],'foreground')).toThrow(/wash/)
 expect(check([base,{...wash,opacityRef:'spacing/5'}])).toThrow(/spacing/)
 expect(check([base,{...wash,source:Object.assign({},wash.source,{css:'red'})}])).toThrow(/wash/)
 const config=project()
 config.components.recipeOverrides={version:1,appearances:{light:{Button:rules([base,{...wash,hidden:true}])}}}
 expect(backgroundUses(config,'gradient','gradient-gray')).toHaveLength(1)
 delete editableGradients(config.themes)['gradient-gray']
 expect(()=>readRegistry(config)).toThrow(/hover.background.wash.*gradient-gray/)
},120000)
