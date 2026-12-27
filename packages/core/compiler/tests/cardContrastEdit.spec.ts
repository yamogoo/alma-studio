import {expect,it} from 'vitest'
import {initialize} from '../src'
import {editProject} from '../src/editor/engine/edit'

it('updates the Card relationship and its platform value in the same edit',()=>{
 const original=initialize({revision:45}).config
 const config=structuredClone(original)
 const prior=original.relationships!.content.card.borderToneOffset
 const value=prior===1?0:1
 editProject({config,edit:{kind:'contrast',field:'cardBorderContrast',value}})
 expect(config.platform.cardBorderContrast).toBe(value)
 expect(config.relationships!.content.card.borderToneOffset).toBe(value)
 expect(original.relationships!.content.card.borderToneOffset).toBe(prior)
 editProject({config,edit:{kind:'contrast',field:'cardContrast',value:0}})
 expect(config.relationships!.content.card.solidToneOffset).toBe(0)
})
