import {it,expect} from 'vitest'
import {initialize,readRegistry,prepareRegistry} from '../src'
import {reviewThemeRemoval,reviewThemeRestore} from '../src/editor/themeRemoval'
import {visualId,updateVisualPolicy,setVariantValue} from '../src/editor/visualStates'
import {addElement,createArchetype} from '../src/editor/themeDefinitions'
const prefix='theme/default/'
const id='archetypes/caret'
const root=prefix+id
const caret=root+'/foreground'
const icon=prefix+'archetypes/icon/primary/foreground'
const highlight=prefix+'archetypes/highlight/foreground'
const directory=[{id:'archetypes',label:'Archetypes',tokens:[id,'archetypes/icon','archetypes/highlight']}]
it('previews replacement, rejects dangling and cyclic edges, then restores one default after reopen',()=>{
 const {config}=initialize({revision:51})
 const rail=createArchetype(config,'Rail')
 const thumb=addElement(config,rail,'Thumb',['background'],'neutral/100')
 updateVisualPolicy(config,rail,p=>{
   p.enabled=false
   p.active=['hover']
   p.rows={[thumb]:{hover:{independent:true}}}
 })
 const hover=visualId(thumb+'/background','hover')
 setVariantValue(config,hover,'dark',caret)
 config.themes.revision!.relative={
   [caret]:{light:{mode:'manual',ref:'accent/600'}},
   [icon]:{light:{mode:'manual',ref:caret}},
   [highlight]:{dark:{mode:'manual',ref:'neutral/500'}}
 }
 const before=JSON.stringify(config)
 const scope={config,directory,id}
 const blocked=reviewThemeRemoval(scope)
 expect(blocked.candidate).toBeUndefined()
 expect(blocked.conflicts.join()).toContain(icon)
 expect(blocked.conflicts.join()).toContain(thumb)
 expect(blocked.references).toContain(caret)
 for(const target of ['opacity/80',icon,root+'/missing']){
    const bad=reviewThemeRemoval({...scope,replace:{[caret]:target}})
    expect(bad.candidate).toBeUndefined()
    expect(bad.conflicts.length).toBeGreaterThan(0)
 }
 const locked=structuredClone(config)
 locked.themes.extended.facets![rail].states!.rows![thumb].hover!.locked=true
 const denied=reviewThemeRemoval({...scope,config:locked,replace:{[caret]:highlight}})
 expect(denied.candidate).toBeUndefined()
 expect(denied.conflicts.join()).toContain('Locked')
 expect(denied.conflicts.join()).toContain(thumb)
 const replacement=reviewThemeRemoval({...scope,replace:{[caret]:highlight}})
 expect(replacement.conflicts).toEqual([])
 expect(replacement.changes.join()).toContain(highlight)
 expect(JSON.stringify(config)).toBe(before)
 const next=initialize({draft:{version:2,config:JSON.parse(JSON.stringify(replacement.candidate))}}).config
 const after=readRegistry(next)
 prepareRegistry(after,{prefix:'alma'})
 expect(after.tokens.some(t=>t.metadata.id===caret)).toBe(false)
 expect(next.themes.revision!.relative![icon].light?.ref).toBe(highlight)
 expect(next.themes.extended.facets![rail].states!.rows![thumb].hover!.values![thumb+'/background'].dark).toBe(highlight)
 const restored=reviewThemeRestore({config:next,id, directory:next.themes.extended.organization!.archetypes!})
 expect(restored.conflicts).toEqual([])
 expect(restored.paths).toContain(caret)
 const result=restored.candidate!
 expect(result.themes.revision!.relative![caret]).toBeUndefined()
 expect(result.themes.revision!.relative![icon].light?.ref).toBe(highlight)
 expect(result.themes.revision!.relative![highlight].dark?.ref).toBe('neutral/500')
 expect(next.themes.extended.organization?.excluded).toEqual([root])
},180000)
