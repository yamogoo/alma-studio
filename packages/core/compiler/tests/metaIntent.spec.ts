import {it,expect} from 'vitest'
import {initialize,buildTheme,readRegistry} from '../src'
import {metaColorPath} from '../src/editor/metaColors'
it('preserves explicit Meta bindings in the active ControlSurface recipe',()=>{
 const {config}=initialize({})
 config.themes.default!.meta!.color!.brand={id:'a',label:'Brand',light:'accent/500',dark:'danger/500'}
 config.themes.extended.archetypes={controlSurface:[{operation:'override',id:'action',roleRef:metaColorPath('brand')}]}
 const doc=buildTheme(config,'light')
 const targets=doc.generated.canonicalTheme.filter(t=>t.id.includes('controlSurface/intent/action/treatment/solid/state/default'))
 expect(targets.find(row=>row.id.endsWith('/background'))?.lightHex).toBe('#D7F75B')
 expect(readRegistry(config).tokens.length).toBeGreaterThan(0)
},30000)
