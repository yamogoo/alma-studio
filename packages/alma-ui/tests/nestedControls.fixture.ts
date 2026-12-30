import {createApp,h} from 'vue'
import {AlmaThemeProvider,Button,defineTheme,Item,ItemControl,List,ListItem,MenuItem,Panel,Slider,Switch} from '@alma-tokens/alma-ui'

// Isolate the Item contract at two tree depths without requiring a registered tree.
export function mountBranches(intents:string[]){
  const branch=(revision:50|51)=>{
    const theme=defineTheme({name:'Branch '+revision,cardSurface:{revision,intents}})
    return h(AlmaThemeProvider,{theme,mode:'light'},()=>h('div',{role:'tree','data-branch':revision},[
      h('button','Before branch'),
      h(Item,{role:'treeitem',treatment:'solid','aria-expanded':true},()=>[
        h(MenuItem,{label:'Parent'}),
        h('div',{role:'group'},[
          h(Item,{role:'treeitem',treatment:'outline'},()=>h(MenuItem,{label:'Nested outline'})),
          h(Item,{role:'treeitem',treatment:'solid'},()=>h(MenuItem,{label:'Nested solid'}))
        ]),
        h(Slider,{label:'Unavailable volume',modelValue:40,disabled:true}),
        h(Switch,{label:'Unavailable sound',disabled:true})
      ])
    ]))
  }
  createApp({render:()=>[branch(50),branch(51)]}).mount(document.body.appendChild(document.createElement('div')))
}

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
