import {it,expect} from 'vitest'
import {initialize,generateTokenDocument,readRegistry} from '../src'
import {createArchetype,addElement} from '../src/editor/themeDefinitions'
import {authoredChannelName,editDefinition,renameChannel,updateVisualPolicy,setVariantValue,visualId,assertFacetOwners} from '../src/editor/visualStates'
import {reuseTheme} from '../src/editor/themeReuse'
import {reviewThemeRemoval} from '../src/editor/themeRemoval'
import {resetAppearanceReference} from '../src/editor/tokenAuthoringMutations'
import {tokenClosure} from '../src/editor/dtcg/tokenClosure'

function fixture(){
 const {config}=initialize({revision:52})
 const rail=createArchetype(config,'Rail')
 const thumb=addElement(config,rail,'Thumb',['background','border'],'neutral/100')
 const track=addElement(config,rail,'Track',['background'],'neutral/200')
 const badge=createArchetype(config,'Badge')
 const mark=addElement(config,badge,'Mark',['foreground'],'neutral/300')+'/foreground'
 const base=thumb+'/background',other=track+'/background'
 const hover=visualId(base,'hover')
 const text='theme/default/archetypes/text/primary/foreground'
 updateVisualPolicy(config,rail,p=>{
   p.enabled=true
   p.active=['hover']
   p.rows={[thumb]:{hover:{independent:true}}}
 })
 setVariantValue(config,hover,'light',text)
 config.themes.revision!.relative={
   [other]:{light:{mode:'manual',ref:base}},
   [mark]:{light:{mode:'manual',ref:hover},dark:{mode:'manual',ref:text}}
 }
 const directory=[{id:'archetypes',label:'Root',tokens:['group/test']},{id:'group/test',label:'Test',tokens:[rail,badge]}]
 return {config,directory,rail,thumb,base,hover,other,text,mark}
}
it('duplicates internal edges in two passes and keeps external aliases by identity',()=>{
 const {config,directory,base,hover,other,text,mark}=fixture()
 const initial=JSON.stringify(config)
 const result=reuseTheme({config,directory,action:'duplicate',id:'group/test',label:'Copy'})
 const cloned=initialize({draft:{version:2,config:JSON.parse(JSON.stringify(result.candidate))}}).config
 const copy=(path:string)=>path.replace('themes/extends/','themes/extends/copy-')
 const reg=readRegistry(cloned)
 expect(reg.diagnostics.filter(d=>d.severity==='error')).toEqual([])
 const ids=tokenClosure(reg,{prefix:'alma',layers:[]},[copy(mark),copy(other)]).map(t=>t.metadata.id)
 expect(ids).toEqual(expect.arrayContaining([copy(hover),copy(base),text]))
 for(const original of [base,hover,other,mark])expect(ids).not.toContain(original)
 expect(JSON.stringify(config)).toBe(initial)
 expect(()=>reuseTheme({config:cloned,directory:cloned.themes.extended.organization!.archetypes!,action:'duplicate',id:'group/test',label:'Copy'})).toThrow(/duplicate/i)
},90000)
it('inherits live parent colors and states, resets local exceptions and detaches without losing effective links',()=>{
 const {config,directory,rail,base,hover,other}=fixture()
 const {candidate,id}=reuseTheme({config,directory,action:'extend',id:rail,label:'Child'})
 const child=(path:string)=>path.replace(rail,id)
 const dir=candidate.themes.extended.organization!.archetypes!
 const relative=candidate.themes.revision!.relative!
 relative[base]={light:{mode:'manual',ref:'accent/600'}}
 relative[child(base)]={light:{mode:'manual',ref:'neutral/500'}}
 setVariantValue(candidate,hover,'dark','accent/200')
 const fields=()=>new Map(generateTokenDocument(candidate).theme.map(t=>[t.id,t]))
 const edited=fields()
 expect(edited.get(child(base))?.light.colorRef).toBe('neutral/500')
 expect(edited.get(child(hover))?.dark.colorRef).toBe(hover)
 expect(edited.get(child(other))?.light.colorRef).toBe(other)
 resetAppearanceReference(candidate,child(base),'light')
 const linked=fields()
 expect(linked.get(child(base))?.light.colorRef).toBe(base)
 expect(reviewThemeRemoval({config:candidate,directory:dir,id:rail}).candidate).toBeUndefined()
 const invalid=structuredClone(candidate)
 invalid.themes.extended.facets![rail].parent=id
 expect(()=>assertFacetOwners(invalid)).toThrow(/cyclic/i)
 const split=reuseTheme({config:candidate,id,action:'detach',directory:dir})
 const detached=new Map(generateTokenDocument(split.candidate).theme.map(t=>[t.id,t]))
 expect(detached.get(child(base))?.light.colorRef).toBe('accent/600')
 expect(detached.get(child(other))?.light.colorRef).toBe(child(base))
 expect(detached.get(child(hover))?.dark.colorRef).toBe('accent/200')
 expect(split.candidate.themes.extended.facets![id].parent).toBeUndefined()
},100000)

it('inherits live labels until overridden, detached or duplicated',()=>{
 const {config,directory,rail,thumb}=fixture()
 const defaults={background:'Background',border:'Border'}
 const rename=(cfg:typeof config,key:string,label?:string)=>renameChannel(editDefinition(cfg,key),'background',label,defaults)
 rename(config,thumb,'Fill')
 const {candidate,id}=reuseTheme({config,directory,action:'extend',id:rail,label:'Child'})
 const part=thumb.replace(rail,id)
 const label=(cfg:typeof config,key=part)=>authoredChannelName(cfg,key,'background')
 expect(label(candidate)).toBe('Fill')
 rename(candidate,thumb,'Paper')
 expect(label(candidate)).toBe('Paper')
 rename(candidate,part,'Text')
 rename(candidate,thumb,'media')
 expect(label(candidate)).toBe('Text')
 expect(authoredChannelName(candidate,part,'background',true)).toBe('media')
 rename(candidate,part)
 const loaded=initialize({draft:{version:2,config:JSON.parse(JSON.stringify(candidate))}}).config
 expect(label(loaded)).toBe('media')
 for(const action of ['duplicate','detach'] as const){
   const result=reuseTheme({action,id,label:'Copy',config:loaded,directory:loaded.themes.extended.organization!.archetypes!})
   rename(result.candidate,thumb,'Page')
   expect(label(result.candidate,part.replace(id,result.id))).toBe('media')
 }
},90000)
