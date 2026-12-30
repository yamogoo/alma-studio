import {expect,it} from 'vitest'
import {initialize} from '../src'

it('rejects an unsupported Outline draft before changing author provenance or component data',()=>{
  const id='theme/default/control/input/treatment/outline/container/state/default/border'
  const config={
    themes:{revision:{version:46},default:{bindings:[{id,light:'neutral/25',lightOrigin:'user'}]}},
    components:{custom:{control:'input'}},
  }
  const original=structuredClone(config)
  expect(()=>initialize({draft:{version:2,config}})).toThrow(/Unsupported Core 46/)
  expect(config).toEqual(original)
})
