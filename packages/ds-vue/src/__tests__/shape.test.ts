import {mount} from '@vue/test-utils'
import {it,expect} from 'vitest'
import {h} from 'vue'
import Shape from '../components/surfaces/shape/Shape.vue'
import {AlmaThemeProvider} from '../composables/useAlmaTheme'
import {makeShape,cornerParameters} from '@alma-tokens/tokens/shapes'

it('keeps native corners independent of interaction semantics and preserves the slot through changes',async()=>{
  const wrapper=mount(Shape,{props:{shape:'shape.basic.rounded-rectangle'},slots:{default:'<button>Continue</button>'}})
  const button=wrapper.get('button').element
  expect(wrapper.find('svg').exists()).toBe(false)
  expect(wrapper.attributes('role')).toBeUndefined()
  expect(wrapper.attributes('tabindex')).toBeUndefined()
  expect(wrapper.get('.paint').attributes('style')).toContain('12px')
  await wrapper.setProps({parameters:{topLeftRadius:0},treatment:'outline'})
  expect(wrapper.get('.paint').attributes('style')).toContain('0px')
  expect(wrapper.get('button').element).toBe(button)
  wrapper.unmount()
})
it('inherits a shape asset and resolves its nested theme reference through the existing provider',()=>{
  const shape=makeShape('corners','Panel',cornerParameters(['convex'],[18]))
  const ref='shape.custom.panel'
  const wrapper=mount(AlmaThemeProvider,{props:{overrides:{shapes:{[ref]:shape}}},slots:{default:()=>
    h(AlmaThemeProvider,{overrides:{shapeBindings:{panel:{ref,parameters:{topRightRadius:5}}}}},()=>h(Shape,{shape:'panel'}))}})
  expect(wrapper.get('.paint').attributes('style')).toContain('18px 5px')
  expect(shape.parameters.topRightRadius).toBe(18)
  wrapper.unmount()
})
