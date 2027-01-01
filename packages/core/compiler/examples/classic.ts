import {defineTheme} from '@alma-tokens/core-tokens/theme'

export const hoverOnly=defineTheme({
  archetype:{control:{action:{solid:{background:{hover:'action.700'}}}}},
})
export const borderOnly=defineTheme({
  archetype:{control:{action:{solid:{statePattern:{border:{alpha:[0,1,2,0,1]}}}}}},
})

export const classic=defineTheme({
  name:'Classic example',preset:'alma-default',
  meta:{color:{
    ref:{primary:'#6750A4',indicator:'#B42318'},
    roles:{action:{baseColor:'ref.primary'},danger:{baseColor:'ref.indicator'}},
    patterns:{validation:{
      error:{background:{default:'danger.50'},foreground:{default:'danger.900'},border:{default:'danger.600',hover:'danger.700'}},
    }},
  }},
  statePattern:{foreground:{tone:[0,0,0,0,0]}},
  archetype:{
    control:{
      statePattern:{background:{tone:[0,-1,-2,0,-1]},border:{tone:[0,-1,-2,0,-1],alpha:[0,0,0,0,0]}},
      action:{
        statePattern:{border:{tone:[0,-2,-3,0,-2]}},
        solid:{
          statePattern:{border:{alpha:[0,1,2,0,1]}},
          border:{default:{color:'action.300',alpha:8}},
          background:{default:'action.600',pressed:'action.900'},
        },
      },
    },
  },
  recipes:{input:{intents:{action:'action'},assignments:{
    action:{solid:{error:{
      fill:{source:'local',local:{default:{light:'danger/200',dark:'danger/800'}}},
      boundary:{source:'fill'},message:{source:'shared'},
    }},outline:{error:'shared'}},
    neutral:{outline:{error:'shared'},solid:{error:'shared'}},
  }}},
  tokens:{'color.text.primary.fg':{path:'color.role.action.900'}},
  modes:{dark:{tokens:{'color.text.primary.fg':{path:'color.role.action.100'}}}},
})
