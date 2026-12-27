import { expect, it } from 'vitest'
import { fieldChanges } from '../src/editor/workbench/product/contracts/stateDiff'

it('distinguishes null and absent fields, ignores object key order and owns its output values', () => {
  const prior = {name:'cart', parts:{left:1, right:2}, removed:null}
  const next = {parts:{right:2, left:1}, name:'cart', added:[true]}
  const changes = fieldChanges('state','cart',prior,next)
  next.added[0] = false
  expect(changes).toEqual([
    {field:'cart',category:'state',operation:'add',path:['added'],next:[true]},
    {field:'cart',category:'state',operation:'remove',path:['removed'],previous:null},
  ])
  expect(fieldChanges('context','density',null,'md')[0]).toMatchObject({operation:'replace',previous:null,next:'md'})
})

it('uses declared item IDs, separating edits, reordering and index shifts after insertion', () => {
  const a = {id:'a',price:1}, b = {id:'b',price:2}, c = {id:'c',price:3}
  const changes = fieldChanges('state','items',[a,b],[b,{...a,price:4}],'id')
  expect(changes.filter(c => c.operation==='move').map(c => c.path)).toEqual([['b'],['a']])
  expect(changes.at(-1)).toMatchObject({path:['a','price'],previous:1,next:4})
  expect(fieldChanges('state','items',[a,b],[c,a,b],'id')).toEqual([
    {category:'state',field:'items',path:['c'],operation:'add',next:c},
  ])
  expect(() => fieldChanges('state','items',[a],[a,a],'id')).toThrow(/identity/)
  expect(() => fieldChanges('state','items',[{}],[a],'id')).toThrow(/identity/)
})
