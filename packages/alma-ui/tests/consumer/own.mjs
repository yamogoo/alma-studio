import {defineComponent,h} from 'vue'
export const OwnButton=defineComponent({
  render:()=>h('button',{id:'own',style:{height:'var(--alma-sizing-archetype-control-md-height)'}},'Custom button'),
})
