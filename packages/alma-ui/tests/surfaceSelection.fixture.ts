import {createApp,h} from 'vue'
import {AlmaThemeProvider,Button,defineTheme} from '@alma-tokens/alma-ui'

export function mount(intents:string[]){
 const theme=defineTheme({name:'Selection',components:{IconButton:{defaults:{intent:'neutral'}}},
   controlSurface:{revision:51,intents,treatments:['solid','outline'],inputIntents:['neutral','inverse']}})
 const props={intent:'neutral',treatment:'solid'} as const
 createApp({render:()=>h(AlmaThemeProvider,{theme,mode:'light'},()=>[
   h(Button,props,()=> 'Action'),
   h(Button,{...props,pressed:false},()=> 'Off'),
   h(Button,{...props,pressed:true},()=> 'On'),
   h(Button,{...props,disabled:true},()=> 'Disabled'),
   h('button','End')
 ])}).mount('#app')
}
