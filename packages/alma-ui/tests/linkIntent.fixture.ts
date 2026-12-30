import {createApp,h} from 'vue'
import {Link,Button,AlmaThemeProvider,defineTheme} from '@alma-tokens/alma-ui'

export function mount(intents:string[]){
  const theme=defineTheme({name:'Link sample',controlSurface:{revision:51,intents,treatments:['solid','outline']}})
  createApp({render:()=>h(AlmaThemeProvider,{theme,mode:'light'},()=>[
    h(Link,{href:'#target'},()=>'Link'),
    h(Button,{intent:'action-link',treatment:'outline'},()=>'Link action'),
    h(Button,{intent:'action',treatment:'outline'},()=>'Action')
  ])}).mount('#app')
}
