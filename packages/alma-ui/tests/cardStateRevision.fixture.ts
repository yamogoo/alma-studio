import {createApp,h} from 'vue'
import {AlmaThemeProvider,InteractiveCard,defineTheme} from '@alma-tokens/alma-ui'

type State=NonNullable<InstanceType<typeof InteractiveCard>['$props']['state']>
export function mountCards(intents:string[],states:State[]){
  const theme=defineTheme({name:'Full card states',cardSurface:{revision:49,intents}})
  const treatments=['solid','outline','transparent'] as const
  const rows=()=>intents.flatMap(intent=>treatments.flatMap(treatment=>states.map(state=>
    h(InteractiveCard,{intent,treatment,state},()=>intent+' '+treatment+' '+state))))
  createApp({render:()=>(['light','dark'] as const).map(mode=>
    h(AlmaThemeProvider,{theme,mode,id:mode},rows))}).mount('#app')
}
