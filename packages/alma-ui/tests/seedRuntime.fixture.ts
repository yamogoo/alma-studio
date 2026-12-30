import { createApp, h } from 'vue'
import { AlmaThemeProvider, Button, Card, Input, List, ListItem, ListStack, Panel, PanelContainer, Sidebar, SidebarContainer, ItemControl, ItemContainer, ItemContent, ItemInfo, defineTheme, surfaceButtonRules } from '@alma-tokens/alma-ui'
import { createColorRuntime, type ColorManifest } from '@alma-tokens/colors/runtime'

const theme = defineTheme({
  name: 'Pinned', components: {IconButton:{defaults:{intent:'neutral'}}},
  controlSurface: { revision: 47, intents: ['neutral','accent','danger','success','warning'] },
  cardSurface: { revision: 47, intents: ['neutral','panel','item'] },
})
const fields = { intent:'neutral', treatment:'solid' } as const
function sidebar(){
  const row = () => h(ListItem, { treatment:'solid', arrangement:'joined' }, {
    default: () => h(ItemContainer, {}, () => h(ItemContent, {}, () => h(ItemInfo, { title:'Project' }))),
    trailing: () => h(ItemControl, { separated:true }, () => h(Button, fields, () => 'Home')),
  })
  const list = () => h(List, {}, () => h(ListStack, { gap:'none' }, row))
  const panel = () => h(Panel, {}, () => h(PanelContainer, {}, list))
  return h(Sidebar, { inlineSize:'fill', style:{backgroundColor:'transparent'} }, () => h(SidebarContainer, {}, panel))
}
function scope(id:string, mode:'light'|'dark', nested=false): import('vue').VNode {
  return h(AlmaThemeProvider, { theme, mode, id, style:{backgroundColor:mode==='light'?'#ffffff':'#000000'} }, () => [
    h(Button, fields, () => 'Confirm'),
    h(Input, { ...fields, 'aria-label':'Subject', defaultValue:'Subject' }),
    h(Card, fields, () => 'Details'),
    sidebar(),
    h(Button, { ...fields, disabled:true }, () => 'Busy'),
    h(Input, { ...fields, disabled:true, 'aria-label':'Unavailable', modelValue:'Unavailable' }),
    nested ? scope('nested','dark') : null,
  ])
}
createApp({ render: () => [scope('light','light',true), scope('dark','dark')] }).mount('#app')
Object.assign(window, {
  bind(css:string) {
    const names = [...css.matchAll(/(--alma-color-controlsurface-[\w-]+)\s*:/g)]
    const style = document.createElement('style')
    style.textContent = surfaceButtonRules(Object.fromEntries(names.map(m => [m[1], ''])))
    document.head.append(style)
  },
  rebuild(hex:string) {
    const rebuilt=defineTheme({name:'Rebuilt',colors:{ocean:hex},roles:{action:'ocean',neutral:'ocean'}})
    return (['action','neutral'] as const).map(id=>[
      rebuilt.value(`color.role.${id}.500`),rebuilt.value('color.palette.ocean.500'),
    ])
  },
  start(manifest: ColorManifest, id='light') {
    const live = createColorRuntime({ manifest, target: document.getElementById(id)! })
    if(id==='light')live.attach(document.querySelector<HTMLElement>('#dark')!)
    return live
  },
})
