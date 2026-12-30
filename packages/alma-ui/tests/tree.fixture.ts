import {createApp, h, ref} from 'vue'
import {AlmaThemeProvider, defineTheme, Tree, TreeStack, TreeContainer, TreeItem, Tag, Icon, Panel, ListItem} from '@alma-tokens/alma-ui'
import type { Density } from '@alma-tokens/alma-ui'

export const density = ref<Density>('default')
export const guides = ref(true)
export const inverse = ref(false)
export const open = ref(true)
export const activated = ref('')
export const selected = ref('leaf')
export function mount(intents:string[],cards:string[]){
  const theme = defineTheme({name:'Tree scope',controlSurface:{revision:51,intents},cardSurface:{revision:51,intents:cards}})
  const item = (id:string, label:string, children? : () => unknown, props = {}) =>
    h(TreeItem,{value:id,label,compositionIntent:'primary',defaultExpanded:true,...props},{
      children,
      trailing:()=>h(Tag,{count:id==='leaf'?0:1386}),
    })
  const deep = (level:number):ReturnType<typeof item> => item('d'+level,'Long accessible label at depth '+level,
    level === 9 ? undefined : () => deep(level+1))
  const tree = (name:string, files:boolean) => h(Tree,{
    label:name,guides:files || guides.value,inlineDensity:files?'default':density.value,defaultSelectedValue:'leaf',
    ...(!files && {selectedValue:selected.value, 'onUpdate:selectedValue':(id:string)=>selected.value=id}),
    onActivate:(id:string)=>activated.value=id,
  },()=>h(TreeContainer,{inset:'none'},()=>h(TreeStack,{},()=>[
    item('root','Tokens',()=>[
      item('first','First'),
      item('disabled','Disabled',undefined,{disabled:true}),
      item('branch','Branch',()=>item('inner','Inner',()=>h(TreeItem,{
        label:'Control surface',value:'leaf',compositionIntent:'primary',
      },{...(files && {leading:()=>h(Icon,{name:'check',size:16})}),trailing:()=>h(Tag,{count:0})})),
        files?{}:{expanded:open.value,'onUpdate:expanded':(value:boolean)=>open.value=value,
          compositionIntent:inverse.value?'inverse':'primary'}),
      deep(1),
    ]),
    h(TreeItem,{value:'end',label:'End'}),
  ])))
  createApp({render:()=>h(AlmaThemeProvider,{theme,mode:'light'},()=>[
    h(Panel,{style:{display:'grid',gridTemplateColumns:'repeat(3, minmax(0, 1fr))'},intent:'panel',compositionIntent:'primary',treatment:'solid'},()=>[
      tree('Labels',false),tree('Files',true),
      h(ListItem,{compositionIntent:'primary',treatment:'solid'},()=> 'Flat row'),
    ]),
  ])}).mount('#app')
}
