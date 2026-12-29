import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, expect, it } from 'vitest'
import { h } from 'vue'
import { AlmaThemeProvider, Button, Input, Menu, IconButton, SplitButton, Toggle } from '../index'
import { defineTheme } from '../theme'

enableAutoUnmount(afterEach)
const theme = defineTheme({ name: 'Restricted', controlSurface: { intents: ['action', 'accent'] } })
it('keeps the built-in menu trigger independent of public intent capability', () => {
  const wrapper = mount(AlmaThemeProvider, { props: { theme }, slots: { default: () => h(Menu, { items: [] }) } })
  const trigger = wrapper.get('[data-button-binding="trigger"]')
  expect(trigger.attributes('data-button-intent')).toBeUndefined()
  expect(trigger.attributes('data-button-prominence')).toBeUndefined()
  expect(trigger.attributes('data-button-treatment')).toBe('solid')
})
it('rejects explicit unavailable neutral, including inherited component defaults', () => {
  expect(() => mount(AlmaThemeProvider, { props: { theme }, slots: { default: () => h(Button, { intent: 'neutral' }) } })).toThrow(/ControlSurface.neutral/)
  expect(() => defineTheme({ name: 'Child', base: theme, components: { Button: { defaults: { intent: 'neutral' } } } })).toThrow(/ControlSurface.neutral/)
  expect(mount(Button, { props: { intent: 'neutral' } }).attributes('data-button-intent')).toBe('neutral')
})
it('applies the effective button subset and omits the inactive prominence axis', () => {
  const scoped = defineTheme({ name: 'Restricted', controlSurface: { intents: ['action', 'accent'], buttonIntents: ['accent'] } })
  const render = (selection: Parameters<typeof defineTheme>[0]['controlSurface'], intent: 'action'|'accent' = 'accent') =>
    mount(AlmaThemeProvider, {
      props: { theme: defineTheme({ name: 'Child', base: scoped, controlSurface: selection }) },
      slots: { default: () => h(Button, { intent }) },
    }).get('button')
  expect(render(undefined).attributes('data-button-prominence')).toBeUndefined()
  expect(render({ intents: ['action', 'accent'], prominence:'low' }).attributes('data-button-prominence')).toBe('low')
  expect(() => render(undefined,'action')).toThrow(/ControlSurface.action/)
  expect(() => render({ intents: ['action','accent'], buttonIntents:['action','accent'] })).toThrow(/selection/)
  expect(mount(Button).attributes('data-button-prominence')).toBe('high')
})
it('omits disabled prominence in the field and its built-in stepper', () => {
  const wrapper = mount(AlmaThemeProvider, { props: { theme }, slots: { default: () => h(Input, { type: 'number' }) } })
  expect(wrapper.findAll('[data-prominence]')).toHaveLength(0)
  expect(wrapper.findAll('[data-button-binding="trigger"]')).toHaveLength(2)
})

it('maps historical Input presentations without publishing an intent, and validates explicit choices', () => {
  const limited = defineTheme({ name: 'Fields', base: theme, controlSurface: {
    intents: ['accent','action'], inputIntents: ['accent'],
  } })
  const field = (intent?:string) => mount(AlmaThemeProvider, {
    props: {theme:limited}, slots: {default:()=>h(Input,{intent})},
  }).get('.alma-input')
  for(const presentation of [undefined,'plain','primary']) {
    const wrapper = field(presentation)
    expect(wrapper.attributes('data-presentation')).toBe(presentation??'primary')
    expect(wrapper.attributes('data-intent')).toBeUndefined()
  }
  expect(field('accent').attributes('data-intent')).toBe('accent')
  for(const unavailable of ['neutral','action','missing'])expect(()=>field(unavailable)).toThrow(/Unavailable Input/)
  expect(mount(Input,{props:{intent:'plain'}}).attributes('data-intent')).toBe('plain')
  expect(()=>defineTheme({name:'Expanded',base:limited,controlSurface:{intents:['accent','action'], inputIntents:['action']}})).toThrow(/Input/)
})

it('uses the available default for implicit Classic controls without rewriting authored values',()=>{
 const theme=defineTheme({name:'Compact',controlSurface:{revision:51,intents:['neutral'],treatments:['solid']},
   components:{Button:{defaults:{intent:'neutral'}},IconButton:{defaults:{intent:'neutral'}}}})
 const controls=mount(AlmaThemeProvider,{props:{theme},slots:{default:()=>[
   h(Toggle,{},()=> 'Active'),
   h(IconButton,{label:'Open'}),
   h(SplitButton,{label:'Split',items:[]})
 ]}})
 const parts=controls.findAll('[data-button-intent]')
 expect(parts.length).toBeGreaterThanOrEqual(4)
 for(const el of parts){
   expect(el.attributes('data-button-intent')).toBe('neutral')
   expect(el.attributes('data-button-treatment')).toBe('solid')
 }
 expect(()=>defineTheme({name:'Broken',base:theme,components:{IconButton:{defaults:{treatment:'transparent'}}}})).toThrow(/treatment/)
 expect(()=>mount(AlmaThemeProvider,{props:{theme},slots:{default:()=>h(Toggle,{intent:'action'})}})).toThrow(/ControlSurface.action/)
 expect(mount(Toggle).attributes('data-button-treatment')).toBe('transparent')
})

it('keeps number stepper controls independent of Core 51 field feedback',()=>{
  const theme=defineTheme({name:'Independent number controls',
    controlSurface:{revision:51,intents:['neutral','action'],treatments:['solid','outline'],inputIntents:['neutral','inverse']},
    components:{Button:{defaults:{intent:'neutral'}},IconButton:{defaults:{intent:'neutral'}}}})
  for (const flags of [{},{invalid:true},{success:true},{warning:true},{info:true}]){
    const wrapper=mount(AlmaThemeProvider,{props:{theme},slots:{default:()=>[
      h(Input,{type:'number',modelValue:'7',...flags}),
      h(Input,{type:'number',modelValue:'8',stepper:{intent:'action',treatment:'outline'},...flags}),
    ]}})
    const [implicit,explicit]=wrapper.findAll('.alma-input-stepper')
    expect(implicit.findAll('button')).toHaveLength(2)
    for(const el of implicit.findAll('button')){
      expect(el.attributes('data-button-binding')).toBe('trigger')
      expect(el.attributes('data-button-intent')).toBeUndefined()
      expect(el.attributes('data-button-treatment')).toBe('solid')
    }
    expect(explicit.findAll('button')).toHaveLength(2)
    for(const el of explicit.findAll('button')){
      expect(el.attributes('data-button-intent')).toBe('action')
      expect(el.attributes('data-button-treatment')).toBe('outline')
    }
    wrapper.unmount()
  }
  expect(()=>mount(AlmaThemeProvider,{props:{theme},slots:{default:()=>
    h(Input,{type:'number',stepper:{treatment:'transparent'}})}})).toThrow(/Inactive InputStepper treatment/)
  expect(()=>defineTheme({name:'Inactive stepper',base:theme,
    components:{InputStepper:{defaults:{treatment:'transparent'}}}})).toThrow(/treatment/)
})
