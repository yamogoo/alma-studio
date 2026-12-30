import {createApp,h,ref} from 'vue'
import {AlmaThemeProvider,Button,CardDescription,CardTitle,InteractiveCard,Dialog,Direction,Input,Select,defineTheme} from '@alma-tokens/alma-ui'
import {Shield} from '@lucide/vue'
import '@alma-tokens/alma-ui/styles.css'
import './theme.css'
import policy from './policy.json'
import cardSurface from './card.json'

import {OwnButton} from './own.mjs'
const selected=ref('a')
const name=ref('')
const theme=defineTheme({name:'Consumer',controlSurface:policy,...cardSurface?{cardSurface}:{}})
const events=[]
const nested=()=>h(Dialog,{
  title:'Edit format',description:'Select a format',
  'onUpdate:open':open=>events.push(open?'dialog.open':'dialog.close'),
},{
  trigger:()=>h(Button,{intent:'neutral',size:'md',treatment:'solid'},{
    default:()=> 'Edit format',
    'leading-slot':()=>h(Shield,{'aria-hidden':true}),
  }),
  default:()=>h(Select,{
    label:'Format',items:[{value:'a',label:'Text'},{value:'b',label:'Number'}],
    modelValue:selected.value,
    'onUpdate:modelValue':value=>{selected.value=value;events.push(value)},
    onOpen:()=>events.push('list.open'),onClose:()=>events.push('list.close'),
  }),
})
const scope=ref('light')
const app=createApp({render:()=>h(AlmaThemeProvider,{theme,mode:'dark'},()=>[
  h(Direction,{dir:'rtl',locale:'ar'},()=>h('section',{dir:'rtl',id:'local','data-theme':scope.value,'data-density':'default'},[
    h(OwnButton),nested(),
    ...cardSurface?[...cardSurface.interactivePairs,{intent:'neutral',treatment:'solid'}].map(pair=>
      h(InteractiveCard,pair,()=>[h(CardTitle,()=> 'Collection'),h(CardDescription,()=> 'Select this collection')])):[],
    h(Input,{'aria-label':'Name',modelValue:name.value,invalid:!name.value,
      'onUpdate:modelValue':value=>{name.value=value;events.push('input')}}),
  ])),
])})
app.mount('#app')
window.consumer={events,change:mode=>{scope.value=mode},dispose:()=>app.unmount()}
