import {createApp,h} from 'vue'
import {AlmaThemeProvider,Button,CardDescription,CardTitle,defineTheme,Input,InputGroup,InputOTP,InputStepper,InteractiveCard,Link,SearchInput,SegmentedControl,Select,Textarea} from '@alma-tokens/alma-ui'

export function mount(intents:string[],fields:string[],cards:string[]){
 const theme=defineTheme({name:'Coverage',components:{IconButton:{defaults:{intent:'neutral'}}},
   controlSurface:{revision:51,intents,inputIntents:fields,treatments:['solid','outline']},cardSurface:{revision:51,intents:cards}})
 const items=[{value:'a',label:'Alpha'},{value:'b',label:'Beta'}]
 const cases=cards.flatMap(intent=>(['solid','outline','transparent'] as const).flatMap(treatment=>
   (['default','hover','pressed','selected','focused','disabled'] as const).map(state=>
    h(InteractiveCard,{intent,treatment,state},()=>[h(CardTitle,()=> 'Title'),h(CardDescription,()=> 'Description')]))))
 createApp({render:()=>h(AlmaThemeProvider,{theme,mode:'light'},()=>[
   h('button','Before'),
   h(SegmentedControl,{modelValue:'a',label:'Mode',items}),
   h('button','After'),
   h(Link,{href:'#sample'},()=> 'Action'),
   h(Button,{intent:'neutral'},()=> 'Action'),
   h(Input,{placeholder:'Empty',presentation:'primary',invalid:true}),
   h(Input,{modelValue:'Filled',presentation:'plain',info:true}),
   h(SearchInput,{invalid:true,'aria-label':'Search'}),
   h(Textarea,{modelValue:'Body',invalid:true}),
   h(InputOTP,{label:'OTP',length:3,invalid:true}),
   h(InputGroup,{invalid:true,modelValue:'Grouped'}),
   h(Input,{modelValue:'42'},{'trailing-slot':()=>h(InputStepper)}),
   h('section',{class:'steppers'},[{}, {invalid:true},{warning:true},{success:true},{info:true}].map((status,i)=>
     h(Input,{type:'number',modelValue:'5','aria-label':'Quantity '+i,...status}))),
   h(Select,{label:'Options',items,modelValue:'a'}),
   h('section',{class:'feedback-fields'},[
     h('button','Before fields'),
     h(Input,{modelValue:'Read only',readonly:true,info:true}),
     h(Input,{modelValue:'Disabled',disabled:true,info:true}),
     h(InputOTP,{label:'Code',length:3,info:true}),
     h(InputGroup,{modelValue:'Grouped',info:true}),
     h(SearchInput,{info:true,'aria-label':'Find'}),
   ]),
   h('section',{class:'cases'},cases)
 ])}).mount('#app')
}
