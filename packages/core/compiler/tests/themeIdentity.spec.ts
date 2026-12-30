import {expect,it} from 'vitest'
import {compileThemeOverrides,initialize,productArtifact,readRegistry,webFiles} from '../src'
import {dependencyIndex} from '../src/editor/dtcg/tokenClosure'
import {resolveNames} from '../src/editor/dtcg/naming'
import {createArchetype,addElement} from '../src/editor/themeDefinitions'
import {editDefinition,renameChannel} from '../src/editor/visualStates'
import {editDirectory,treeRoot,type TreeEdit} from '../src/editor/themeTree'
import type {ThemeBuilderConfig} from '../src/editor/domain'

const reopen=(config:ThemeBuilderConfig)=>initialize({draft:{version:2,config:JSON.parse(JSON.stringify(config))}}).config

it('preserves imported channel overrides including former defaults and path-like text',()=>{
 const {config}=initialize({revision:53})
 const id='theme/default/archetypes/cardSurface'
 const names={foreground:'Text',foregroundLow:'Primary',background:'media',border:'component.theme.border'}
 editDefinition(config,id).names=names
 const rail=createArchetype(config,'opacity/interactive','rail')
 const part=addElement(config,rail,'media',['background'],'neutral/100')
 editDefinition(config,part).names={background:'theme/default/archetypes/interactive'}
 const loaded=reopen(config)
 expect(loaded.themes.extended.facets![rail].label).toBe('opacity/interactive')
 expect(loaded.themes.extended.tables![part].names).toEqual({background:'theme/default/archetypes/interactive'})
 expect(loaded.themes.extended.roles.find(role=>role.path==='rail/media')?.label).toBe('media')
 expect(loaded.themes.extended.tables![id].names).toEqual(names)
 expect(reopen(loaded).themes.extended.tables![id].names).toEqual(names)
},30000)

it('keeps canonical graph edges, public names, aliases, recipes and pinned product overrides across presentation edits',()=>{
 const {config}=initialize({revision:53})
 const text='archetypes/text',source='theme/default/'+text+'/primary/foreground'
 const icon='theme/default/archetypes/icon/primary/foreground'
 const rail=createArchetype(config,'Rail')
 const thumb=addElement(config,rail,'Thumb',['background','border'],'neutral/100')
 const ink=thumb+'/background'
 const track=addElement(config,rail,'Track',['background'],'neutral/200')
 config.themes.revision!.relative={[ink]:{light:{mode:'manual',ref:source}},[icon]:{light:{mode:'manual',ref:ink}}}
 config.components.recipeOverrides={version:1,appearances:{light:{Button:[{when:{size:'md'},set:{root:{color:{token:ink}}}}]}}}
 const pin={revisionId:'identity-fixture-51',version:'1.0.0'}
 const patch={extends:{tokens:{'brand.ink':{path:'color.role.accent.500'}}},radiusBase:6}
 const items=[{value:text,label:'Text'},{value:rail,label:'Rail'}]
 const groups=[{id:treeRoot,label:'Root',tokens:[text,rail]}]
 const preset=new Map([[text,'Text']])
 const edit=(change:TreeEdit)=>editDirectory(config,config.themes.extended.organization?.archetypes??groups,items,change,preset)
 function evidence(){
   const saved=reopen(config)
   const registry=readRegistry(saved)
   const {forward,reverse}=dependencyIndex(registry.tokens)
   expect(forward.get(icon)).toContain(ink)
   expect(reverse.get(source)).toContain(ink)
   const options={prefix:'alma'}
   const recipes=registry.componentRecipes!.filter(r=>r.id==='Button')
   const scoped=productArtifact({...registry,componentRecipes:recipes},{mode:'optimized'})
   expect(scoped.report.reasons[ink]?.kind).toBe('recipe')
   const files=webFiles(scoped.registry,options)
   expect(files['overrides/button.css']).toContain('rail')
   const product=compileThemeOverrides(saved,pin,patch)
   expect(product.tokensCss).toContain('--alma-brand-ink: var(--alma-color-role-accent-500)')
   expect(product.overridesCss).toBeTruthy()
   return {
    forward,reverse,paths:resolveNames(registry.tokens,options).byId,
    roles:saved.themes.extended.roles.map(r=>[r.id,r.path,r.channelIds,r.values]),
    tokens:registry.tokens,aliases:saved.themes.aliases,bindings:saved.themes.revision!.relative,
    overrides:saved.components.recipeOverrides,recipes,product,files
   }
 }
 const before=evidence()
 edit({action:'create',id:'group/reading',label:'Reading',parent:treeRoot})
 edit({action:'move',id:rail,parent:'group/reading'})
 edit({action:'rename',id:rail,label:'Text'})
 items[1].label='Text'
 edit({action:'rename',id:text,label:'Reading text'})
 items[0].label='Reading text'
 edit({action:'move',id:text,parent:treeRoot})
 expect(config.themes.extended.organization!.archetypes![0].tokens).toEqual(['group/reading',text])
 config.themes.extended.facets![rail].elements=[track,thumb]
 const table=editDefinition(config,thumb)
 const defaults={background:'Background',border:'Border'}
 renameChannel(table,'background','Fill',defaults)
 expect(evidence()).toEqual(before)
 renameChannel(table,'background',undefined,defaults)
 edit({action:'resetName',id:text})
 expect(evidence()).toEqual(before)
},180000)
