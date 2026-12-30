import {createApp,h} from 'vue'
import {AlmaThemeProvider,Button,Input,SearchInput,InteractiveCard,CardTitle,CardDescription,defineTheme,ListItem} from '@alma-tokens/alma-ui'

export function mount(intents:string[],fields:string[],cards:string[],revision:50|51=50){
 const theme=defineTheme({name:'Classic',components:{IconButton:{defaults:{intent:'neutral'}}},
   controlSurface:{revision,intents,inputIntents:fields},cardSurface:{revision,intents:cards}})
 const statuses=['none','invalid','warning','success','info']
 createApp({render:()=>h(AlmaThemeProvider,{theme,mode:'light'},()=>[
   ...fields.flatMap(intent=>statuses.flatMap(status=>(['outline','solid'] as const).map(treatment=>
     h(Input,{intent,treatment,placeholder:'Placeholder',modelValue:'',invalid:status==='invalid',
       success:status==='success',warning:status==='warning',info:status==='info','aria-label':intent+' '+treatment+' '+status},
       {'trailing-slot':()=>h('span',{class:'alma-input__message'},status)})))),
   h(SearchInput,{invalid:true,'aria-label':'Search'}),
   h(Input,{intent:'neutral',invalid:true,disabled:true,'aria-label':'Disabled'}),
   ...cards.map(intent=>h(InteractiveCard,{intent},()=>[
     h(CardTitle,()=>intent),h(CardDescription,()=> 'Description')])),
   h(Input,{intent:'inverse',readonly:true,treatment:'transparent',presentation:'plain',info:true,'aria-label':'Readonly'}),
   h(ListItem,()=> 'Row'),h(Button,{intent:'neutral'},()=> 'Action')
 ])}).mount('#app')
}
