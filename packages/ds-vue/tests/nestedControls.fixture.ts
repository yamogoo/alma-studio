import {createApp,h} from 'vue'
import {AlmaThemeProvider,Button,defineTheme,ItemControl,List,ListItem,MenuItem,Panel,Slider,Switch} from '@alma-tokens/ds-vue'

export function mount(intents:string[],inputIntents:string[],cards:string[]){
 const theme=defineTheme({name:'Nested controls',controlSurface:{revision:51,intents,inputIntents},
   cardSurface:{revision:51,intents:cards},components:{IconButton:{defaults:{intent:'neutral'}}}})
 const treatments=['solid','outline','transparent'] as const
 createApp({render:()=>h(AlmaThemeProvider,{theme,mode:'light'},()=>[
   ...treatments.flatMap(panel=>treatments.map(item=>h('section',{'data-case':panel+'-'+item},[
     h('button','Before'),
     h(Panel,{treatment:panel},()=>h(List,()=>h(ListItem,{treatment:item},{
       default:()=>h(MenuItem,{label:'Settings'}),
       trailing:()=>h(ItemControl,()=>[
         h('div',{style:{width:'160px'}},[h(Slider,{label:'Volume',modelValue:40})]),
         h(Switch,{label:'Sound'}),
         h(Button,{intent:'neutral',disabled:true},()=> 'Unavailable'),
         h(Button,{intent:'neutral'},()=> 'Save')
       ])
     })))
   ])))
 ])}).mount('#app')
}
