import {it,expect} from 'vitest'
import {initialize,generateTokenDocument} from '../src'
import {defaultDirectory,editDirectory,effectiveDirectory,validateDirectory,treeRoot,type TreeEdit} from '../src/editor/themeTree'

it('validates moves and preserves membership order through rename, ungroup and reopen',()=>{
 const {config}=initialize({revision:51})
 const items=['text','icon','thumbnail'].map(value=>({value:'archetypes/'+value,label:value}))
 const directory=defaultDirectory([{id:'content',label:'Content',standalone:false,items}],[])
 const group='group/content',folder='group/new',sub='group/sub'
 const current=()=>effectiveDirectory(config,directory,items)
 const change=(edit:TreeEdit)=>editDirectory(config,current(),items,edit)
 const before=generateTokenDocument(config).theme
 expect(config.themes.extended.organization?.archetypes).toBeUndefined()
 change({action:'create',parent:group,id:folder,label:'Featured'})
 change({action:'create',parent:folder,id:sub,label:'Nested'})
 change({action:'move',parent:folder,id:items[0].value,before:sub})
 change({action:'move',parent:group,id:folder,before:items[2].value})
 change({action:'rename',id:items[0].value,label:'Reading'})
 expect(config.themes.extended.facets?.['theme/default/archetypes/text']?.label).toBe('Reading')
 const good=JSON.stringify(config)
 expect(()=>change({action:'move',id:group,parent:sub})).toThrow(/cyclic/)
 expect(()=>change({action:'move',id:folder,parent:folder})).toThrow(/cyclic/)
 expect(()=>change({action:'create',id:'group/dup',parent:folder,label:'Nested'})).toThrow(/duplicate/i)
 expect(JSON.stringify(config)).toBe(good)
 change({action:'ungroup',id:folder})
 expect(current().find(g=>g.id===group)?.tokens).toEqual([items[1].value,items[0].value,sub,items[2].value])
 const restored=initialize({draft:{version:2,config:JSON.parse(JSON.stringify(config))}}).config
 expect(restored.themes.extended.organization?.archetypes).toEqual(current())
 expect(generateTokenDocument(restored).theme).toEqual(before)
 expect(()=>validateDirectory([{id:treeRoot,label:'Root',tokens:[folder]}])).toThrow(/missing/i)
},60000)

import {createArchetype,addElement,removeElement} from '../src/editor/themeDefinitions'
import {updateVisualPolicy,visualId} from '../src/editor/visualStates'
import {enableAxis,attachOption,contextPath} from '../src/editor/themeFacets'
it('protects links into an element in active and dormant matrices',()=>{
 const {config}=initialize({revision:51})
 const rail=createArchetype(config,'Rail')
 const thumb=addElement(config,rail,'Thumb',['background'],'neutral/100')
 const track=addElement(config,rail,'Track',['background'],'neutral/300')
 enableAxis(config,rail,'intent')
 const pair=attachOption(config,rail,'intent','Calm','')
 const channel=thumb+'/background',target=track+'/background'
 const hover=visualId(contextPath(channel,pair),'hover')
 const variant=thumb+'/'+pair
 updateVisualPolicy(config,rail,p=>{
   p.enabled=false
   p.active=['hover']
   p.rows={
     [variant]:{hover:{independent:true,targets:[contextPath(channel,pair)]}},
     [track]:{hover:{independent:true,values:{[target]:{dark:hover}}}}
   }
 })
 expect(()=>removeElement(config,thumb)).toThrow(/referenced/)
 updateVisualPolicy(config,rail,p=>{delete p.rows![track]})
 const icon='theme/default/archetypes/icon/primary/foreground'
 config.themes.revision!.relative={[icon]:{light:{mode:'manual',ref:channel}}}
 const original=JSON.stringify(config)
 expect(()=>removeElement(config,thumb)).toThrow(/referenced/)
 expect(JSON.stringify(config)).toBe(original)
 delete config.themes.revision!.relative
 const reduced=removeElement(config,thumb)
 expect(reduced.themes.extended.facets![rail].states?.rows).toEqual({})
 expect(reduced.themes.extended.facets![rail].elements).toEqual([track])
},30000)

import {reviewThemeRemoval} from '../src/editor/themeRemoval'
it('reviews group removal against external aliases and never deletes an external consumer',()=>{
 const {config}=initialize({revision:51})
 const rail=createArchetype(config,'Rail')
 const thumb=addElement(config,rail,'Thumb',['background'],'neutral/100')
 const group='group/rail'
 const directory=[{id:treeRoot,label:'Root',tokens:[group,'archetypes/text']},{id:group,label:'Rail',tokens:[rail]}]
 const icon='theme/default/archetypes/icon/primary/foreground'
 config.themes.revision!.relative={[icon]:{light:{mode:'manual',ref:thumb+'/background'}}}
 const original=JSON.stringify(config)
 const blocked=reviewThemeRemoval({config,directory,id:group})
 expect(blocked.candidate).toBeUndefined()
 expect(blocked.conflicts.join()).toContain(icon)
 expect(JSON.stringify(config)).toBe(original)
 delete config.themes.revision!.relative
 const removed=reviewThemeRemoval({config,directory,id:group})
 expect(removed.conflicts).toEqual([])
 expect(removed.candidate!.themes.extended.organization?.archetypes).toEqual([{id:treeRoot,label:'Root',tokens:['archetypes/text']}])
 expect(removed.candidate!.themes.extended.facets?.[rail]).toBeUndefined()
 const preset=reviewThemeRemoval({config,directory,id:'archetypes/text'})
 expect(preset.conflicts.join()).toContain(icon)
 expect(preset.candidate).toBeUndefined()
},120000)
