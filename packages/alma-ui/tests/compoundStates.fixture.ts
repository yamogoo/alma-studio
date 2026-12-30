import {createApp,h,reactive} from 'vue'
import {AlmaThemeProvider,Button,Input,Switch,defineTheme} from '@alma-tokens/alma-ui'

export const state=reactive({status:'invalid',readOnly:false,checked:true,disabled:false,clicks:0,selected:true})
export function mount(intents:string[],inputIntents:string[]){
  const theme=defineTheme({name:'Compound states',controlSurface:{revision:51,intents,inputIntents}})
  createApp({render:()=>h(AlmaThemeProvider,{theme,mode:'light'},()=>[
    h('button',{id:'before'},'Before'),
    h(Button,{intent:'neutral',pressed:state.selected,disabled:state.disabled,onClick:()=>state.clicks++},()=> 'Action'),
    h(Input,{intent:'neutral',treatment:'outline',placeholder:'Value',modelValue:'',readonly:state.readOnly,
      disabled:state.disabled,invalid:state.status==='invalid',success:state.status==='success',
      info:state.status==='info',warning:state.status==='warning','aria-label':'Field'}),
    h(Switch,{modelValue:state.checked,disabled:state.disabled,label:'Choice','onUpdate:modelValue':value=>state.checked=value}),
  ])}).mount('#app')
}
