import {createSSRApp,h,nextTick,ref} from 'vue'
import {renderToString} from 'vue/server-renderer'
import {expect,it} from 'vitest'
import Button from '../components/actions/button/Button.vue'
import Input from '../components/forms/input/Input.vue'

it('hydrates the same controlled choices without serializing transient presentation',async()=>{
  const disabled=ref(true)
  const component={render:()=>h('section',[
    h(Button,{pressed:true,disabled:disabled.value},()=> 'Choice'),
    h(Input,{modelValue:'',readonly:true,invalid:true,placeholder:'Name'}),
  ])}
  const markup=await renderToString(createSSRApp(component))
  expect(markup).toEqual(await renderToString(createSSRApp(component)))
  expect(markup).not.toContain('focusVisible')
  const host=document.createElement('div')
  host.innerHTML=markup
  const native=host.querySelector('button')
  const app=createSSRApp(component)
  app.mount(host)
  try{
    expect(host.querySelector('button')).toBe(native)
    expect(native?.disabled).toBe(true)
    expect(native?.getAttribute('aria-pressed')).toBe('true')
    expect(host.querySelector('input')?.readOnly).toBe(true)
    expect(host.querySelector('[data-validation=invalid]')).toBeTruthy()
    disabled.value=false
    await nextTick()
    expect(native?.disabled).toBe(false)
    expect(native?.getAttribute('aria-pressed')).toBe('true')
  }finally{app.unmount()}
})
