import {mount} from '@vue/test-utils'
import {it,expect} from 'vitest'
import {h} from 'vue'
import {Router,RouteTrigger} from '../index'
import type {RouterDefinition} from '@alma-tokens/compiler/editor/workbench/product/contracts/navigation'
it('resolves explicit parent actions without giving local children competing state',async()=>{
 const definition:RouterDefinition={id:'outer',initial:'a',routes:['a','b'].map(id=>({id,view:id,name:id})),transition:{strategy:'instant'},topology:'same'}
 const wrapper=mount(Router,{props:{definition},slots:{default:({state:outer})=>
  h(Router,{definition:{...definition,id:'nested'}},{default:({state:local}:{state:{active:string}})=>[
   h(RouteTrigger,{binding:{scope:'parent',event:'click',action:{type:'next'}}},()=>h('button',outer.active)),
   h(RouteTrigger,{binding:{event:'click',action:{type:'next'}}},()=>h('button',local.active))
  ]})}})
 const buttons=wrapper.findAll('button')
 expect(buttons).toHaveLength(2)
 await buttons[0].trigger('click')
 expect(wrapper.text()).toBe('ba')
 await buttons[1].trigger('click')
 expect(wrapper.text()).toBe('bb')
 wrapper.unmount()
})
