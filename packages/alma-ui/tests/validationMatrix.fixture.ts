import {createApp,h} from 'vue'
import {AlmaThemeProvider,Input,SearchInput,defineTheme} from '@alma-tokens/alma-ui'

export function mount(intents:string[],inputIntents:string[],placement:'below'|'inline'){
  const theme=defineTheme({name:'Validation matrix',controlSurface:{revision:51,intents,inputIntents}})
  const cases=[]
  for(const intent of inputIntents)for(const treatment of ['solid','outline','transparent'] as const)
    for(const presentation of ['plain','primary'] as const)for(const filled of [false,true])
      for(const state of ['default','hover','pressed','focused','disabled'])
        for(const status of ['none','invalid','warning','success','info']){
          const flags={invalid:status==='invalid',warning:status==='warning',success:status==='success',info:status==='info'}
          const props={intent,treatment,presentation,modelValue:filled?'Sample':'',placeholder:'Placeholder',
            disabled:state==='disabled','data-state':state,'aria-label':[intent,treatment,presentation,filled,state,status].join(' '),...flags}
          const id='note-'+cases.length
          // The consumer owns placement. Both variants consume the same typed recipe part.
          const below=placement==='below'
          cases.push(h(Input,{...props,'aria-describedby':id,
            style:below?{position:'relative',marginBottom:'30px'}:undefined},
            {'trailing-slot':()=>h('span',{id,class:'alma-input__message',
              style:below?{position:'absolute',top:'calc(100% + 6px)',insetInlineStart:0}:undefined},'Note')}))
        }
  createApp({render:()=>h(AlmaThemeProvider,{theme,mode:'light'},()=>[
    h(SearchInput,{invalid:true,'aria-label':'Search'}),...cases
  ])}).mount('#app')
}
