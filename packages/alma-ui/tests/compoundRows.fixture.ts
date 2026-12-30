import {createApp,h,nextTick,ref} from 'vue'
import {AlmaThemeProvider,Button,Card,CardDescription,Item,MenuItem,Panel,defineTheme} from '@alma-tokens/alma-ui'

// Isolated disclosure behavior for the pending TreeView. Only MenuItem, Item,
// Button, Card and Panel are registered components in this fixture.
export const expanded=ref(true)
export const actions=ref(0)
export const activations=ref(0)
export function mount(intents:string[],cards:string[]){
  const theme=defineTheme({name:'Compound rows',controlSurface:{revision:51,intents},cardSurface:{revision:51,intents:cards}})
  const data=[{label:'Parent',children:[{label:'Child'},{label:'Sibling'}]}]
  type Node={label:string;children?:Node[]}
  const tree=(node:Node):ReturnType<typeof h>=>{
    const child=node.label==='Child'
    return h('div',{role:'treeitem','aria-selected':child,'aria-expanded':node.children?expanded.value:undefined},[
      h(Item,{treatment:'solid'},()=>[
        h(MenuItem,{selected:child,label:node.label,onClick:()=>{
          if(node.children)expanded.value=!expanded.value
          else activations.value++
        }}),
        ...(child?[h(Button,{intent:'neutral',onClick:()=>actions.value++},()=> 'Nested action')]:[])
      ]),
      node.children&&expanded.value?h('div',{role:'group'},node.children.map(tree)):null,
    ])
  }
  async function collapse(e:KeyboardEvent){
    if(e.key!=='ArrowLeft'||!expanded.value)return
    expanded.value=false
    await nextTick()
    document.querySelector<HTMLElement>('[role=tree] button')?.focus()
  }
  createApp({render:()=>h(AlmaThemeProvider,{theme,mode:'light'},()=>[
    h(Card,{intent:'neutral',treatment:'solid'},()=>[
      h(CardDescription,()=> 'Description'),
      h(Panel,{treatment:'solid'},()=>h('div',{role:'tree',onKeydown:collapse},data.map(tree)))
    ])
  ])}).mount('#app')
}
