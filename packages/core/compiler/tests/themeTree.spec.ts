import {it,expect} from 'vitest'
import {initialize,generateTokenDocument,readRegistry,productArtifact,webFiles} from '../src'
import {defaultDirectory,editDirectory,effectiveDirectory,validateDirectory,treeRoot,type TreeEdit} from '../src/editor/themeTree'

it('validates moves and preserves membership order through rename, ungroup and reopen',()=>{
 const {config}=initialize({revision:53})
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

it('restores a preset name without reseeding, moving or changing its authored choices',()=>{
 const {config}=initialize({revision:53})
 const id='archetypes/controlSurface'
 const path='theme/default/'+id
 const custom='themes/extends/child'
 const items=[{value:id,label:'Actions'},{value:custom,label:'ControlSurface'}]
 const directory=defaultDirectory([{id:'base',label:'Actions group',standalone:false,items}],[])
 const ext=config.themes.extended
 const schema=(ext.facets??={})[path]={label:'Actions',elements:[]}
 const names=new Map([['group/base','Base Surfaces'],[id,'ControlSurface']])
 const restore=(key:string)=>editDirectory(config,effectiveDirectory(config,directory,items),items,{action:'resetName',id:key},names)
 restore('group/base')
 expect(ext.organization?.archetypes?.[1]).toEqual({id:'group/base',label:'Base Surfaces',tokens:[id,custom]})
 const before=JSON.stringify(config)
 expect(()=>restore(custom)).toThrow(/No preset name/)
 expect(()=>restore(id)).toThrow(/Duplicate name/)
 expect(JSON.stringify(config)).toBe(before)
 items[1].label='Child'
 restore(id)
 expect(schema).toEqual({elements:[]})
 expect(ext.organization?.archetypes?.[1].tokens).toEqual([id,custom])
},30000)

it('keeps public IDs and Button output identical after moving, renaming and resetting ControlSurface',()=>{
 const {config}=initialize({revision:53})
 const id='archetypes/controlSurface',base='group/base',nested='group/nested'
 const items=[{value:id,label:'ControlSurface'}]
 const names=new Map([[base,'Base Surfaces'],[id,'ControlSurface']])
 const defaults=defaultDirectory([{id:'base',label:'Base Surfaces',standalone:false,items}],[])
 function output(){
   const reopened=initialize({draft:{version:2,config:structuredClone(config)}}).config
   const registry=readRegistry(reopened)
   const button=registry.componentRecipes!.filter(recipe=>recipe.id==='Button')
   expect(button).toHaveLength(1)
   const scoped=productArtifact({...registry,componentRecipes:button},{mode:'optimized'}).registry
   const files=webFiles(scoped,{prefix:'alma'})
   expect(files['components/button.css']).toBeTruthy()
   return {ids:registry.tokens.map(token=>token.metadata.id),files}
 }
 const before=output()
 const apply=(edit:TreeEdit)=>editDirectory(config,effectiveDirectory(config,defaults,items),items,edit,names)
 apply({action:'create',id:nested,parent:treeRoot,label:'Nested'})
 apply({action:'rename',id:base,label:'Basis'})
 apply({action:'rename',id,label:'Actions'})
 items[0].label='Actions'
 apply({action:'move',id,parent:nested})
 expect(output()).toEqual(before)
 apply({action:'resetName',id})
 items[0].label='ControlSurface'
 apply({action:'resetName',id:base})
 expect(config.themes.extended.facets?.['theme/default/'+id]).toBeUndefined()
 expect(config.themes.extended.organization?.archetypes?.find(g=>g.id===nested)?.tokens).toEqual([id])
 expect(output()).toEqual(before)
},90000)

import {createArchetype,addElement,removeElement} from '../src/editor/themeDefinitions'
import {updateVisualPolicy,visualId} from '../src/editor/visualStates'
import {enableAxis,attachOption,contextPath} from '../src/editor/themeFacets'
it('protects links into an element in active and dormant matrices',()=>{
 const {config}=initialize({revision:53})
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
 const {config}=initialize({revision:53})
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
