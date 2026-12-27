import {expect,it} from 'vitest'
import {productionRoot,previewGraph,metaUtilities} from '../src/editor/workbench/product/contracts/metaUtils'
import {emptyProduct,emptyMatrix,responsiveBreakpoints} from '../src'
it('projects wrappers by slot without consulting build inclusion or mutating source',()=>{
 const source={definitionId:'shell',buildIncluded:false}
 const graph=previewGraph(source,true)
 expect(productionRoot(graph)).toBe(source)
 expect(productionRoot(graph,'omit')).toBeUndefined()
 expect(productionRoot(previewGraph(source,false))).toBe(source)
 expect(graph).toMatchObject({type:'deviceMockup',Screen:{type:'app',Root:{source}}})
 expect(metaUtilities.deviceMockup.accept).toBe(metaUtilities.app.id)
 expect(()=>productionRoot({type:'deviceMockup',Screen:{type:'button'}} as never)).toThrow(/Screen/)
})
it('uses inherited, token-bound and local matrix thresholds as half-open ranges',()=>{
 const product=emptyProduct()
 product.extends={id:'base',revision:'1',definitions:{},defaults:{},overrides:{},matrix:{...emptyMatrix(),thresholds:{tablet:{name:'Tablet',value:{token:'breakpoint/md'}}}}}
 product.matrix={...emptyMatrix(),thresholds:{large:{name:'Wide',value:1200}}}
 expect(responsiveBreakpoints(product,{mediaTokens:{'breakpoint/md':700}}).map(r=>[r.min,r.until])).toEqual([[0,700],[700,1200],[1200,Infinity]])
})
