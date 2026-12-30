import {it,expect} from 'vitest'
import {initialize,readRegistry} from '../src'
import {createColorToken} from '../src/editor/themeDefinitions'
import {contextPath,facetCoordinates,enableAxis,attachOption} from '../src/editor/themeFacets'
import {updateVisualPolicy,setVariantValue,visualId} from '../src/editor/visualStates'
import {reviewFacetOption} from '../src/editor/themeRemoval'

it('retains explicit and dormant paint when a local option is disabled or detached and protects its users',()=>{
 const {config}=initialize({revision:53,starter:'empty'})
 const owner=createColorToken(config,'Signal','neutral/100')
 enableAxis(config,owner,'intent')
 const pair=attachOption(config,owner,'intent','Caution','')
 const base=contextPath(owner+'/foreground-value',pair)
 const hover=visualId(base,'hover')
 updateVisualPolicy(config,owner,p=>{
   p.enabled=true
   p.active=['hover']
   p.rows={[owner+'/'+pair]:{hover:{independent:true,targets:[base]}}}
 })
 setVariantValue(config,hover,'light','neutral/800')
 config.themes.revision!.relative={[base]:{dark:{mode:'manual',ref:'neutral/300'}}}
 const scope={config,owner,axis:'intent' as const,key:'caution'}
 const before=JSON.stringify(config)
 const ids=(c:typeof config)=>readRegistry(c).tokens.map(t=>t.metadata.id)
 const published=ids(config)
 expect(published).toContain(hover)
 expect(reviewFacetOption({...scope,action:'disable',consumers:[{binding:hover}]}).candidate).toBeUndefined()
 expect(reviewFacetOption({...scope,key:'default',action:'delete'}).candidate).toBeUndefined()
 for(const action of ['disable','detach'] as const){
   const review=reviewFacetOption({...scope,action})
   expect(review.conflicts).toEqual([])
   expect(review.count).toBe(2)
   expect(review.pairs).toEqual([pair])
   const off=initialize({draft:{version:2,config:JSON.parse(JSON.stringify(review.candidate))}}).config
   expect(facetCoordinates(off,owner)).toHaveLength(2)
   expect(ids(off)).not.toContain(base)
   expect(ids(off)).not.toContain(hover)
   const invalid=structuredClone(off)
   invalid.themes.revision!.relative![owner+'/'+pair+'/missing']={dark:{mode:'manual',ref:'neutral/300'}}
   expect(()=>readRegistry(invalid)).toThrow(/channel target|missing/i)
   const restored=reviewFacetOption({...scope,config:off,action:'restore'}).candidate!
   expect(ids(restored)).toEqual(published)
   expect(restored.themes.extended.facets).toEqual(config.themes.extended.facets)
   expect(restored.themes.revision!.relative).toEqual(config.themes.revision!.relative)
   const deleted=reviewFacetOption({...scope,config:off,action:'delete'})
   expect(deleted.conflicts).toEqual([])
   expect(JSON.stringify(deleted.candidate)).not.toContain('/intent/caution')
 }
 expect(JSON.stringify(config)).toBe(before)
 enableAxis(config,owner,'treatment')
 attachOption(config,owner,'treatment','Tinted',pair)
 expect(reviewFacetOption({...scope,action:'delete'}).candidate).toBeUndefined()
},90000)

it('identifies active recipes and inherited dependencies before hiding a pair',()=>{
 const {config}=initialize({revision:53})
 const owner=createColorToken(config,'Badge','neutral/100')
 enableAxis(config,owner,'treatment')
 const pair=attachOption(config,owner,'treatment','Tinted','')
 const token=contextPath(owner+'/foreground-value',pair)
 const scope={config,owner,axis:'treatment' as const,key:'tinted',action:'disable' as const}
 config.components.recipeOverrides={version:1,appearances:{light:{Button:[{when:{},set:{root:{color:{token}}}}]}}}
 const blocked=reviewFacetOption(scope)
 expect(blocked.candidate).toBeUndefined()
 expect(blocked.conflicts.join()).toContain('Button → '+token)
 delete config.components.recipeOverrides
 attachOption(config,owner,'treatment','Wash',pair)
 const linked=reviewFacetOption(scope)
 expect(linked.candidate).toBeUndefined()
 expect(linked.conflicts.join()).toContain('treatment/wash inherits '+pair)
},90000)
