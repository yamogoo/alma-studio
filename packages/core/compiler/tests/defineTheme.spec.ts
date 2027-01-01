import Ajv2020 from 'ajv/dist/2020'
import schema from '../src/schemas/themeBuilderConfig.schema.json'
import {describe,it,expect,beforeAll} from 'vitest'
import {initialize,readRegistry,registryStylesheet,defineTheme,applyTheme,type ClassicTheme} from '../src'
import {classic,hoverOnly,borderOnly} from '../examples/classic'
import {applySteps,offset} from '../src/editor/themeSteps'
import {themeInputs} from '../src/editor/themeInputs'
import {appliedField,feedbackStatuses} from '../src/editor/validationPattern'
import type {ResolvedAlias,ThemeBuilderConfig} from '../src/editor/domain'
import {bindThemeKeys} from '../src/editor/dtcg/themeKeys'
import {hexColor} from '../src/editor/dtcg/registry'
import {newRole} from '../src/editor/themeTokens'

let parent:ThemeBuilderConfig
beforeAll(()=>{
 parent=initialize({}).config
 parent.themes.revision!.surfaces={controlSurface:{states:{focused:{independent:true}}}}
},60000)

const order=['default','hover','pressed','focused','selected']
const root='theme/default/archetypes/controlSurface/intent/action/treatment/solid/state/'
function project(theme:ClassicTheme){return applyTheme(parent,theme)}
function choices(theme:ClassicTheme){
 const rows=order.flatMap(state=>['background','border','foreground'].map(channel=>({
  id:root+state+'/'+channel,light:'action/300',dark:'action/300',lightOpacityRef:'opacity/8',darkOpacityRef:'opacity/8',
 } as ResolvedAlias)))
 applySteps(project(theme),rows)
 return (key:string)=>rows.filter(r=>r.id.endsWith('/'+key))
}
describe('Classic authoring',()=>{
 it('exports one valid editable schema for declarations and combined sparse scopes',()=>{
  const validator=new Ajv2020({strict:false}).compile({$defs:schema.$defs,...schema.$defs.model0.properties.themeDefinition})
  expect(validator(classic),JSON.stringify(validator.errors)).toBe(true)
  expect(validator({archetype:{input:{neutral:{solid:{border:{selected:'action.100'}}}}}})).toBe(false)
 })
 it('requires the registered signature, preserves a sibling treatment and a sibling intent',()=>{
  const c=project(classic)
  const rows=['action/solid','action/outline','accent/solid'].flatMap(pair=>order.map(state=>({
    id:root.replace('action/treatment/solid',pair.replace('/','/treatment/'))+state+'/border',
    light:'action/300',dark:'action/300',lightOpacityRef:'opacity/8',darkOpacityRef:'opacity/8',
  } as ResolvedAlias)))
  const other=order.flatMap(state=>['background','foreground'].map(channel=>({
    id:root+state+'/'+channel,light:'action/600',dark:'action/600',
  } as ResolvedAlias)))
  applySteps(c,[...rows,...other])
  expect([rows[1],rows[6],rows[11]].map(t=>[t.light,t.lightOpacityRef]))
    .toEqual([['action/100','opacity/12'],['action/100','opacity/8'],['action/200','opacity/8']])
  const wrong=structuredClone(c)
  wrong.themes.states.reverse()
  expect(()=>applySteps(wrong,rows)).toThrow(/state order/)
 })
 it('changes only the supplied cell or property and recomputes from current parents',()=>{
  expect(choices(hoverOnly)('background').map(t=>t.light)).toEqual(['action/300','action/700','action/300','action/300','action/300'])
  const fields=choices(borderOnly)('border')
  expect(fields.map(t=>t.lightOpacityRef)).toEqual([8,12,16,8,12].map(n=>'opacity/'+n))
  expect(fields.every(t=>t.light==='action/300')).toBe(true)
  const data:ClassicTheme=structuredClone(classic)
  const action=data.archetype!.control!.action!,solid=action.solid!
  const paints=()=>choices(data)('background').map(t=>t.light)
  solid.background!.default='action.700'
  expect(paints()).toEqual(['action/700','action/600','action/900','action/700','action/600'])
  delete solid.background!.pressed
  expect(paints()[2]).toBe('action/500')
  solid.background!.pressed='transparent'
  expect(paints()[2]).toBe('#00000000')
  const tone=()=>choices(data)('border')[1].light
  expect(tone()).toBe('action/100')
  action.statePattern!.border!.tone=[0,-1,-1,0,-1]
  expect(tone()).toBe('action/200')
  const child=solid.statePattern!.border!
  child.tone=[0,0,0,0,0]
  expect(tone()).toBe('action/300')
  delete child.tone
  expect(tone()).toBe('action/200')
  delete child.alpha
  expect(choices(data)('border')[1].lightOpacityRef).toBe('opacity/8')
 })
 it('rejects missing steps, literals without anchors, bad tuples and unsupported references',()=>{
  expect(()=>offset([0,25,50],'action/0',-1,'hover')).toThrow(/hover/)
  expect(()=>offset([0,25,50],'#123456',1,'hover')).toThrow(/explicit scale/)
  expect(()=>choices(JSON.parse('{"statePattern":{"border":{"tone":[2,2,0,1,0]}}}'))).toThrow(/starting with 0/)
  expect(()=>choices(JSON.parse('{"archetype":{"control":{"statePattern":{"border":{"tone":[0,1]}}}}}'))).toThrow(/expects/)
  expect(()=>themeInputs(project({meta:{color:{roles:{action:{baseColor:'ref.missing'}}}}}))).toThrow(/missing/)
  expect(()=>themeInputs(project(JSON.parse('{"meta":{"color":{"patterns":{"validation":{"error":{"foreground":{"hover":"danger.50"}}}}}}}')))).toThrow(/foreground.hover/)
  expect(()=>themeInputs(project(JSON.parse('{"version":42}')))).toThrow(/Unsupported/)
 })
 it('keeps four feedback groups shared with independent text, local steps and per-part exceptions',()=>{
  for(const status of feedbackStatuses){
   const c=themeInputs(project(defineTheme({
    archetype:{input:{neutral:{solid:{statePattern:{foreground:{tone:[0,1,2,0]}}}}}},
    recipes:{input:{assignments:{neutral:{solid:{[status]:{
      fill:{source:'shared'},value:{source:'local',local:{default:{light:'danger/200',dark:'danger/600'}}},
      boundary:{source:'shared',overrides:{hover:{light:'accent/500',dark:'accent/300'}}},
      message:{source:'off'},
    }}}}}},
   })))
   const part=(p:'fill'|'boundary'|'value'|'message',state:'hover'|'pressed'|'disabled')=>appliedField(c,'neutral','solid',status,p,state)
   expect(part('fill','hover').id).toContain('/feedback/'+status+'/')
   expect(part('boundary','hover').origin).toBe('overridden')
   expect(part('boundary','pressed').id).toContain('/state/default/border')
   expect(part('value','hover').paint?.light).toBe('danger/300')
   expect(part('value','disabled').origin).toBe('disabled')
   expect(part('message','hover').origin).toBe('off')
  }
 })
 it('uses the real registry, mode overrides and identical aliases after reopening',()=>{
  const edited=project(classic)
  const from=JSON.stringify(edited)
  const registry=readRegistry(edited,'oklch',{includeRecipes:false})
  const tokens=new Map(registry.tokens.map(t=>[t.metadata.id,t]))
  expect(order.map(state=>tokens.get(root+state+'/border')?.variants?.appearance.light)).toMatchObject(
   [300,100,50,300,100].map((n,i)=>({components:Array(3).fill({alias:'colors/roles/action/'+n}),alpha:{alias:'opacity/'+[8,12,16,8,12][i]}})))
  expect(tokens.get('colors/roles/action/500')?.value).toEqual({alias:'colors/primitive/primary/500'})
  expect(tokens.get('theme/default/archetypes/text/primary/foreground')?.variants?.appearance)
    .toMatchObject({light:{alias:'colors/roles/action/900'},dark:{alias:'colors/roles/action/100'}})
  expect(registry.diagnostics.some(d=>d.code==='pattern-exclusion'&&d.message.includes('input'))).toBe(true)
  expect([...tokens.keys()].filter(id=>id.includes('archetypes/feedback/'))).toHaveLength(28)
  const css=registryStylesheet(registry,{prefix:'alma'},'css')
  expect(css).not.toMatch(/statePattern|themeDefinition|baseColor/)
  expect(JSON.stringify(edited)).toBe(from)
  const reopened=initialize({draft:{version:2,config:JSON.parse(from)}}).config
  expect(reopened.themeDefinition).toEqual(classic)
  expect(registryStylesheet(readRegistry(reopened,'oklch',{includeRecipes:false}),{prefix:'alma'},'css')===css).toBe(true)
 },120000)
 it('resolves explicit prefixes, extensions and transitive edges and rejects collisions, missing and changed identities',()=>{
  const c=structuredClone(parent)
  c.themes.extended.roles.push(newRole('rail/thumb','Grip'))
  const path='color.extension.rail.thumb.background',id='themes/extends/rail/thumb/background'
  const key='color.text.primary.fg'
  const source={prefix:'demo',tokens:{[key]:{path:'demo.'+path},[path]:{path:'color.role.action.500'}},modes:{dark:{tokens:{[key]:'#010203'}}}}
  const reg=readRegistry(applyTheme(c,source),'oklch',{includeRecipes:false})
  expect(reg.tokens.find(t=>t.metadata.id===id)?.value).toEqual({alias:'colors/roles/action/500'})
  const bind=(tokens:NonNullable<ClassicTheme['tokens']>)=>bindThemeKeys(applyTheme(c,{tokens}),reg,hexColor,'oklch')
  expect(()=>bind({missing:'#ffffff'})).toThrow(/retired/)
  expect(()=>bind({[key]:{path:'opacity.alpha.100'}})).toThrow(/Incompatible/)
  expect(()=>bind({[key]:'#ffffff',['alma.'+key]:'#ffffff'})).toThrow(/Ambiguous/)
  c.themeIdentities={['alma.'+path]:'retired'}
  expect(()=>bind({[path]:'#ffffff'})).toThrow(/Identity changed/)
  expect(()=>bind({[key]:{path:key}})).not.toThrow()
  expect(()=>registryStylesheet(reg,{prefix:'alma'},'css')).toThrow(/Circular CSS token dependency/)
 },120000)
})
