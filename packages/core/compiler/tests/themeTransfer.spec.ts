import {expect,it} from 'vitest'
import {initialize,readRegistry,generateTokenDocument} from '../src'
import {addElement,createArchetype} from '../src/editor/themeDefinitions'
import {moveElement,reuseTheme} from '../src/editor/themeReuse'
import {reviewThemeRemoval} from '../src/editor/themeRemoval'
import {treeRoot} from '../src/editor/themeTree'
import {facetOwner,enableAxis,attachOption} from '../src/editor/themeFacets'
import {visualId,visualRow,updateVisualPolicy,setVariantValue,authoredChannelName,editDefinition} from '../src/editor/visualStates'
import {channelInventory} from '../src/editor/namedChannels'
import {dependencyIndex} from '../src/editor/dtcg/tokenClosure'
import {resolveNames} from '../src/editor/dtcg/naming'
import type {ThemeBuilderConfig} from '../src/editor/domain'

const reopen=(config:ThemeBuilderConfig)=>initialize({draft:{version:2,config:JSON.parse(JSON.stringify(config))}}).config
function fixture(){
 const {config}=initialize({revision:53})
 const rail=createArchetype(config,'Rail')
 const thumb=addElement(config,rail,'Thumb',['background','border'],'neutral/100')
 const base=thumb+'/background',hover=visualId(base,'hover')
 editDefinition(config,thumb).names={background:'Fill'}
 addElement(config,rail,'Track',['background'],'neutral/200')
 const other=createArchetype(config,'Other')
 const icon='theme/default/archetypes/icon/primary/foreground'
 config.themes.revision!.relative={[icon]:{light:{mode:'manual',ref:hover}}}
 updateVisualPolicy(config,rail,p=>{
   p.enabled=true
   p.active=['hover']
   p.rows={[thumb]:{hover:{independent:true,targets:[base]},pressed:{locked:true,independent:true}}}
 })
 setVariantValue(config,hover,'light','neutral/500')
 enableAxis(config,rail,'intent')
 attachOption(config,rail,'intent','Vivid','',undefined,{[base]:{light:'accent/400',dark:'accent/600'}})
 const directory=[{id:treeRoot,label:'Root',tokens:[rail,other]}]
 return {config,rail,thumb,base,hover,other,icon,directory}
}
it('reserves the original keys after transfer, deletion of the former owner, reopen and recreation',()=>{
 const {config,rail,thumb,base,hover,other,icon,directory}=fixture()
 addElement(config,other,'Grip',['background'],'neutral/300')
 enableAxis(config,other,'intent')
 attachOption(config,other,'intent','Vivid','')
 updateVisualPolicy(config,other,p=>{p.enabled=true;p.active=['hover']})
 const prior=readRegistry(config)
 const before=JSON.stringify(config)
 const planned=moveElement(config,thumb,other)
 expect(JSON.stringify(config)).toBe(before)
 expect(planned.diff).toContain('Reserved · '+base)
 const moved=reopen(planned.config)
 expect(facetOwner(moved,thumb)).toBe(other)
 expect(visualRow(moved,hover)?.values?.[base]?.light).toBe('neutral/500')
 expect(moved.themes.extended.facets![other].states!.rows![thumb].pressed?.locked).toBe(true)
 expect(channelInventory(moved)).toEqual(channelInventory(config))
 const registry=readRegistry(moved)
 const keys=(r:typeof prior)=>resolveNames(r.tokens,{prefix:'alma'}).byId
 expect(keys(registry)).toEqual(keys(prior))
 expect(dependencyIndex(registry.tokens)).toEqual(dependencyIndex(prior.tokens))
 const result=reviewThemeRemoval({config:moved,directory,id:rail})
 expect(result.conflicts).toEqual([])
 const removed=reopen(result.candidate!)
 const again=createArchetype(removed,'Rail')
 expect(again).toBe(rail)
 expect(()=>addElement(removed,again,'Thumb',['foreground'],'neutral/700')).toThrow(/reserved/)
 addElement(removed,again,'Track',['border'],'neutral/200')
 expect(facetOwner(removed,thumb)).toBe(other)
 const final=readRegistry(removed)
 expect(keys(final).get(hover)).toEqual(keys(prior).get(hover))
 expect(dependencyIndex(final.tokens).forward.get(icon)).toContain(hover)
 expect(reviewThemeRemoval({config:removed,directory,id:other}).conflicts.join()).toContain(icon)
},120000)
it('adopts the schema of the first element and preserves moved keys in duplicate, linked and detached relationships',()=>{
 const {config,thumb,base,hover,other,directory}=fixture()
 const moved=moveElement(config,thumb,other).config
 const copy=reuseTheme({config:moved,id:other,directory,action:'duplicate',label:'Copy'})
 const child=reuseTheme({config:moved,id:other,directory,action:'extend',label:'Child'})
 const childThumb=child.id+'/thumb'
 expect(authoredChannelName(child.candidate,childThumb,'background')).toBe('Fill')
 const target=(key:string)=>visualId(key+'/thumb/background','hover')
 const paint=(doc:ThemeBuilderConfig,id:string)=>generateTokenDocument(doc).theme.find(t=>t.id===id)!.light.colorRef
 expect(paint(copy.candidate,target(copy.id))).toBe('neutral/500')
 expect(paint(child.candidate,target(child.id))).toBe(hover)
 const detached=reuseTheme({config:child.candidate,directory:child.candidate.themes.extended.organization!.archetypes!,action:'detach',id:child.id})
 expect(paint(detached.candidate,target(child.id))).toBe('neutral/500')
 expect(authoredChannelName(detached.candidate,childThumb,'background')).toBe('Fill')
 expect(channelInventory(moved).get(base)).toEqual(channelInventory(config).get(base))
},120000)
it('rejects incompatible, linked or colliding moves before writing',()=>{
 const {config,thumb,other,rail}=fixture()
 addElement(config,other,'Grip',['background'],'neutral/400')
 const before=JSON.stringify(config)
 expect(()=>moveElement(config,thumb,other)).toThrow(/hover.*thumb\/background/)
 expect(JSON.stringify(config)).toBe(before)
 addElement(config,other,'Thumb',['border'],'neutral/400')
 expect(()=>moveElement(config,thumb,other)).toThrow(/already used/)
 config.themes.extended.facets![other].parent=rail
 expect(()=>moveElement(config,thumb,other)).toThrow(/Detach/)
})
