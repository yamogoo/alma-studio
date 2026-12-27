import {it,expect} from 'vitest'
import {lightingScope} from '../composables/lighting'
it('culls by influence and honors nested visibility, independent receiver budgets and disposal',()=>{
 const root=lightingScope(),nested=lightingScope(root),other=lightingScope()
 const rect={left:20,top:0,width:20,height:10}
 const light={x:0,y:5,intensity:1,color:'#ff2222',falloff:2,radius:25}
 const remove=root.emit(light)
 expect(other.near(rect,4)).toEqual([])
 expect(nested.near(rect,4)).toEqual([light])
 expect(nested.near({...rect,left:50},4)).toEqual([])
 const second={...light,x:22}
 const stop=nested.emit(second)
 expect(nested.near(rect,1)).toEqual([second])
 expect(nested.near(rect,4)).toHaveLength(2)
 expect(root.near(rect,4)).toEqual([light])
 stop();remove()
 expect(nested.near(rect,4)).toEqual([])
 expect(()=>root.emit({...light,radius:Infinity})).toThrow()
})
